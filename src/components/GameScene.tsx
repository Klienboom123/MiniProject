// Main interactive game scene: Canvas host + RAF loop + keyboard input routing.
// Performance: stealth HUD updates throttled to avoid per-frame React re-renders.
// Supports: dialog with title, wardrobe hiding state, G-key coffee use.

import { useEffect, useRef, useState, useImperativeHandle, forwardRef, useCallback } from "react";
import { GameEngine } from "@/game/engine";
import { render } from "@/game/renderer";
import { Interactable, Vec2 } from "@/game/types";
import { Inventory } from "@/game/inventory";
import { preloadFloorTiles } from "@/game/floorTiles";
import { preloadFurniture } from "@/game/furniture";

export interface GameSceneHandle {
  addCalm: (value: number) => void;
  getEngine: () => GameEngine | null;
}

interface GameSceneProps {
  onMessage: (text: string, title?: string) => void;
  onInteraction: (target: Interactable) => void;
  onFail: (reason: string) => void;
  onStealthUpdate: (calmValue: number) => void;
  onInventoryUpdate: (items: string[]) => void;
  onSuccess: () => void;
  onKillLiQing: () => void;
  onTimeUpdate: (formattedTime: string) => void;
  onItemPickupToast: (itemName: string) => void;
  onHidingChange: (hiding: boolean) => void;
  paused: boolean;
  debugLabels?: boolean;
  debugDarkness?: boolean;
  debugGrid?: boolean;
  dialogActive?: boolean;
}

const HUD_UPDATE_INTERVAL = 200;

const GameScene = forwardRef<GameSceneHandle, GameSceneProps>(function GameScene({
  onMessage,
  onInteraction,
  onFail,
  onStealthUpdate,
  onInventoryUpdate,
  onSuccess,
  onKillLiQing,
  onTimeUpdate,
  onItemPickupToast,
  onHidingChange,
  paused,
  debugLabels,
  debugDarkness,
  debugGrid,
  dialogActive,
}, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const pausedRef = useRef(paused);
  const debugLabelsRef = useRef(debugLabels);
  const debugDarknessRef = useRef(debugDarkness);
  const debugGridRef = useRef(debugGrid);
  const dialogActiveRef = useRef(dialogActive);
  const [promptText, setPromptText] = useState<string | null>(null);
  const [doorPromptText, setDoorPromptText] = useState<string | null>(null);
  const [viewSize, setViewSize] = useState(28);
  const viewSizeRef = useRef(28);

  const lastHudUpdateRef = useRef(0);
  const lastCalmRef = useRef(-1);
  const lastTimeRef = useRef("");
  const onStealthUpdateRef = useRef(onStealthUpdate);
  onStealthUpdateRef.current = onStealthUpdate;

  const onFailRef = useRef(onFail);
  onFailRef.current = onFail;

  const onInventoryUpdateRef = useRef(onInventoryUpdate);
  onInventoryUpdateRef.current = onInventoryUpdate;

  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const onKillLiQingRef = useRef(onKillLiQing);
  onKillLiQingRef.current = onKillLiQing;

  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  const onTimeUpdateRef = useRef(onTimeUpdate);
  onTimeUpdateRef.current = onTimeUpdate;

  const onItemPickupToastRef = useRef(onItemPickupToast);
  onItemPickupToastRef.current = onItemPickupToast;

  const onHidingChangeRef = useRef(onHidingChange);
  onHidingChangeRef.current = onHidingChange;

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) keysRef.current.clear();
  }, [paused]);

  useEffect(() => {
    debugLabelsRef.current = debugLabels;
  }, [debugLabels]);

  useEffect(() => {
    debugDarknessRef.current = debugDarkness;
  }, [debugDarkness]);

  useEffect(() => {
    debugGridRef.current = debugGrid;
  }, [debugGrid]);

  useEffect(() => {
    dialogActiveRef.current = dialogActive;
  }, [dialogActive]);

  useImperativeHandle(ref, () => ({
    addCalm: (value: number) => {
      engineRef.current?.stealth.addCalm(value);
    },
    getEngine: () => engineRef.current,
  }));

  useEffect(() => {
    // Preload room background images
    preloadFloorTiles();
    preloadFurniture();

    const engine = new GameEngine();
    engineRef.current = engine;

    const unsub1 = engine.bus.on("InteractionAvailable", (payload) => {
      setPromptText(payload ? payload.interactionText : null);
    });

    const unsub2 = engine.bus.on("DoorInteractAvailable", (payload) => {
      setDoorPromptText(payload ? payload.text : null);
    });

    const unsub3 = engine.bus.on("FailRequested", (payload) => {
      onFailRef.current(payload.reason);
    });

    const unsub4 = engine.bus.on("InventoryChanged", (payload) => {
      onInventoryUpdateRef.current(payload.items);
    });

    const unsub5 = engine.bus.on("SuccessRequested", () => {
      onSuccessRef.current();
    });

    const unsub6 = engine.bus.on("ShowMessage", (payload) => {
      onMessageRef.current(payload.text, payload.title);
    });

    const unsub7 = engine.bus.on("DoorLocked", (payload) => {
      onMessageRef.current(payload.message, "门");
    });

    const unsub8 = engine.bus.on("ItemPickupToast", (payload) => {
      onItemPickupToastRef.current(payload.itemName);
    });

    const unsub10 = engine.bus.on("KillLiQingRequested", () => {
      onKillLiQingRef.current();
    });

    const unsub9 = engine.bus.on("HidingChanged", (payload) => {
      onHidingChangeRef.current(payload.hiding);
    });

    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(rect.height * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const dir: Vec2 = { x: 0, y: 0 };
      if (!pausedRef.current) {
        const keys = keysRef.current;
        if (keys.has("w") || keys.has("arrowup")) dir.y -= 1;
        if (keys.has("s") || keys.has("arrowdown")) dir.y += 1;
        if (keys.has("a") || keys.has("arrowleft")) dir.x -= 1;
        if (keys.has("d") || keys.has("arrowright")) dir.x += 1;
      }
      engine.update(dir, dt);
      render(ctx, engine.player, engine.nearestInteractable, engine.nearestDoor, viewSizeRef.current, engine.stealth, engine.timedAction, debugLabelsRef.current, engine.facingDirection, dt, engine.isMoving, debugDarknessRef.current, debugGridRef.current);

      // Throttled HUD update
      if (now - lastHudUpdateRef.current >= HUD_UPDATE_INTERVAL) {
        const newCalm = Math.round(engine.stealth.calmValue * 100) / 100;
        if (newCalm !== lastCalmRef.current) {
          lastCalmRef.current = newCalm;
          onStealthUpdateRef.current(engine.stealth.calmValue);
        }

        const timeStr = engine.timeSystem.getFormattedTime();
        if (timeStr !== lastTimeRef.current) {
          lastTimeRef.current = timeStr;
          onTimeUpdateRef.current(timeStr);
        }

        lastHudUpdateRef.current = now;
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (
        ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)
      ) {
        e.preventDefault();
        keysRef.current.add(key);
      } else if (key === "e") {
        if (pausedRef.current) return;
        if (dialogActiveRef.current) return; // Dialog is showing, let Index.tsx handle E
        const target = engineRef.current?.interact();
        if (target) {
          onInteraction(target);
          if (target.kind === "interact" && !target.message && target.id.includes("clock")) {
            const time = engineRef.current?.timeSystem.getFormattedTime() || "??:??";
            onMessageRef.current(`当前时间：${time}`, "时钟");
          } else if ((target.kind === "investigate" || target.kind === "interact") && target.message) {
            onMessageRef.current(target.message, target.name || target.label || "调查");
          } else if (target.kind === "pickup" && target.itemId) {
            const name = Inventory.getItemName(target.itemId);
            onMessageRef.current(`获得了「${name}」`, name);
          }
        }
      } else if (key === "f") {
        if (pausedRef.current) return;
        engineRef.current?.openNearestDoor();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      unsub1();
      unsub2();
      unsub3();
      unsub4();
      unsub5();
      unsub6();
      unsub7();
      unsub8();
      unsub9();
      unsub10();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleZoomChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    setViewSize(v);
    viewSizeRef.current = v;
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-lg border border-slate-700/60 bg-[#0d1117]">
      <canvas ref={canvasRef} className="block h-full w-full" />
      {/* On-screen control hint */}
      <div className="pointer-events-none absolute left-3 top-3 rounded-md bg-black/40 px-3 py-2 text-xs text-slate-300 backdrop-blur-sm">
        <div>WASD 移动 · E 互动 · F 开门</div>
        <div>G 使用咖啡 · Esc 关闭</div>
      </div>
      {/* Debug: viewport zoom slider */}
      <div className="absolute right-3 top-3 flex items-center gap-2 rounded-md bg-black/60 px-3 py-2 text-xs text-slate-300 backdrop-blur-sm">
        <span>视野</span>
        <input
          type="range"
          min={10}
          max={80}
          step={1}
          value={viewSize}
          onChange={handleZoomChange}
          className="h-1 w-24 cursor-pointer accent-blue-400"
        />
        <span className="w-6 text-center">{viewSize}</span>
      </div>
      {/* Live prompt mirror */}
      {promptText && !paused && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-md bg-yellow-400/90 px-3 py-1 text-sm font-semibold text-slate-900">
          {promptText}
        </div>
      )}
      {doorPromptText && !promptText && !paused && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-md bg-yellow-400/90 px-3 py-1 text-sm font-semibold text-slate-900">
          {doorPromptText}
        </div>
      )}
    </div>
  );
});

export default GameScene;