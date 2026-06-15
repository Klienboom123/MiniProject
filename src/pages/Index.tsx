// 一场审判: Full integration with multi-segment Court scenes, dialog overlay,
// wardrobe hiding, G-key coffee use, and all gameplay features.
// Game state machine: CourtOpening → MainGameplay → (CourtFailure → RunRestart → MainGameplay) | CourtSuccess → PrototypeEnded
// Dialog box overlays scene (no squeeze), shows item/NPC name at top, E/Esc to close, does NOT pause time.

import { useCallback, useEffect, useRef, useState } from "react";
import GameScene, { GameSceneHandle } from "@/components/GameScene";
import FlowPuzzle from "@/components/FlowPuzzle";
import CourtScene, { CourtSegmentId, CourtTriggerContext, selectFailureSegment } from "@/components/CourtScene";
import ResourceLoader from "@/components/ResourceLoader";
import { Interactable } from "@/game/types";
import { Inventory } from "@/game/inventory";
import { resetPlayerAnim } from "@/game/playerAnim";
import { resetAllNpcAnims } from "@/game/npcAnim";
import { resetSharedGameState } from "@/game/engine";

// Zhang Xiaohong's letter - 10 segments (module-level constant)
const LETTER_PAGES: string[] = [
  "当你看到这封信的时候，妈妈已经不在这个世界上了。不要怪妈妈狠心丢下你，妈妈实在撑不下去了——撑过了二十年暗无天日的囚禁，撑过了无数个想跳楼的夜晚，我以为生下你就能换得自由，以为忍忍总能看见光，可你爸爸李青，他亲手把我最后一点活路都堵死了。",
  "外人眼里他是成熟稳重的大企业家，是对你和蔼可亲的好父亲，可只有我知道，他内里是个多么偏执、控制欲强到变态的魔鬼。二十年前，他用我家人的工作威胁我，找人堵在我上班的路上骚扰我，断了我所有的后路，逼我不得不跟他结婚。",
  "婚后他直接把我关在这栋别墅里，收走我的身份证、手机，断了我跟所有朋友、家人的联系，我连下楼买瓶水都有司机跟着，多跟小区保安说两句话，回去就要被他关在房间里饿一天。",
  "那时候我还想着逃，他跪在我面前跟我保证，说只要我给他生个孩子，亲手把孩子养到三岁，他就放我走，给我一笔钱，让我想去哪就去哪，再也不干涉我的生活。我信了他的鬼话。于是有了你，我的小颖。",
  "你刚生出来的时候皱巴巴的，像只小猴子，我抱着你，本来只想着等你三岁我就走，再也不回这个鬼地方。可看着你第一次含糊不清喊\"妈妈\"，看着你摇摇晃晃扑到我怀里学走路，看着你受了委屈把脸埋在我颈窝哭，我怎么舍得走啊？我把这辈子所有的爱都给了你，我甚至想，就算一辈子被困在这里也没关系，只要我的女儿能开开心心长大，吃穿不愁，不像我一样从小吃苦。",
  "可李青他根本就是个言而无信的畜生。你三岁那年我跟他提离开的事，他反手就给了我一巴掌，说我生是他李家的人，死是他李家的鬼，敢跑就打断我的腿。从那之后他的控制越来越过分，我穿什么颜色的衣服，吃什么东西，甚至给你班主任发个消息都要他先看过内容才能发。我忍了，为了你我什么都能忍。",
  "可昨天他跟我说，他永远都不会放我走，就算我真的逃到天涯海角他也能把我抓回来，就算我跑了，他还有你，他有的是办法让我主动回来求他。",
  "我的小颖，对不起，妈妈对不起你，没办法看着你考大学，没办法看着你穿婚纱。你要记住，妈妈不是不要你，妈妈是真的活不下去了。你以后长大了，千万不要像妈妈一样懦弱，不要什么都听你爸爸的，你要自己做决定，要过自己想过的日子，要走得远远的，不要被他控制一辈子。我希望我走之后你还能穿你最喜欢的帆布鞋。",
  "若是有除了李青之外的人看到这封信，请你们做个见证：我张晓红的死，全是李青一手造成的。是他用卑劣手段逼我结婚，是他非法拘禁我二十多年，是他一次次违背承诺断我活路，是他拿我的女儿要挟我，把我逼上绝路的。他不是什么乐善好施的企业家，他光鲜亮丽的外表下面，藏的都是烂透了的心肺。希望老天有眼，能让他得到应有的报应，不要让他再继续披着人皮害人。",
  "最后再抱一抱我的小颖，妈妈爱你，永远都爱你。",
];

type GameState =
  | "game_intro"
  | "court_opening"
  | "main_gameplay"
  | "court_failure"
  | "court_success"
  | "court_end_choice" // ending 2: waiting for player choice
  | "court_final_segment" // playing choice A or B
  | "prototype_ended";

export default function Index() {
  const [resourcesLoaded, setResourcesLoaded] = useState(false);
  const [gameState, setGameState] = useState<GameState>("game_intro");

  // Fade transition state
  const [fadeOut, setFadeOut] = useState(false);
  const [fadeIn, setFadeIn] = useState(true);
  const pendingStateRef = useRef<GameState | null>(null);

  // Discovery state (no flash animation, direct fade to court)
  const [discoveryActive, setDiscoveryActive] = useState(false);
  const [discoveryReason, setDiscoveryReason] = useState(""); // kept for handleFail logic
  const discoveryActiveRef = useRef(false);
  const gameStateRef = useRef<GameState>("game_intro");

  // Debug toggles
  const [debugLabels, setDebugLabels] = useState(false);
  const [debugDarkness, setDebugDarkness] = useState(false);
  const [debugGrid, setDebugGrid] = useState(false);

  // Dialog state (overlay on scene, does NOT pause time)
  const [dialogText, setDialogText] = useState<string | null>(null);
  const [dialogTitle, setDialogTitle] = useState<string>("");

  // Multi-page dialog state
  const [dialogPages, setDialogPages] = useState<string[]>([]);
  const [dialogPageIndex, setDialogPageIndex] = useState(0);
  const dialogPagesCallbackRef = useRef<(() => void) | null>(null);

  // Gameplay HUD state
  const [lastTarget, setLastTarget] = useState<Interactable | null>(null);
  const [calmValue, setCalmValue] = useState(5.0);
  const [inventoryItems, setInventoryItems] = useState<string[]>([]);
  const [safeOpen, setSafeOpen] = useState<string | null>(null);
  const [safeInput, setSafeInput] = useState("");
  const [safeError, setSafeError] = useState(false);
  const [gameTime, setGameTime] = useState("02:00");
  const [pickupToast, setPickupToast] = useState<string | null>(null);
  const [isHiding, setIsHiding] = useState(false);
  const gameSceneRef = useRef<GameSceneHandle>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Court progress
  const courtProgressRef = useRef({ failCount: 0, hasOpenedSafe2: false });
  const [courtSegmentId, setCourtSegmentId] = useState<CourtSegmentId>("court_00_opening");

  // Keep refs in sync with state for stable callback access
  useEffect(() => { discoveryActiveRef.current = discoveryActive; }, [discoveryActive]);
  useEffect(() => { gameStateRef.current = gameState; }, [gameState]);

  // Fade-in on mount
  useEffect(() => {
    const timer = setTimeout(() => setFadeIn(false), 600);
    return () => clearTimeout(timer);
  }, []);

  // Transition helper - uses a counter to ensure useEffect always re-fires
  const fadeSeqRef = useRef(0);
  const [fadeSeq, setFadeSeq] = useState(0);

  const transitionTo = useCallback((nextState: GameState) => {
    pendingStateRef.current = nextState;
    // Always increment seq to re-trigger the effect even if fadeOut is already true
    fadeSeqRef.current++;
    setFadeSeq(fadeSeqRef.current);
    setFadeOut(true);
  }, []);

  useEffect(() => {
    if (!fadeOut) return;
    const timer = setTimeout(() => {
      const next = pendingStateRef.current;
      if (next) {
        setGameState(next);
        pendingStateRef.current = null;
      }
      setFadeOut(false);
      setFadeIn(true);
      setTimeout(() => setFadeIn(false), 600);
    }, 600);
    return () => clearTimeout(timer);
  }, [fadeOut, fadeSeq]);

  // Dialog: show with title (item name or NPC name)
  const showDialog = useCallback((text: string, title?: string) => {
    setDialogPages([]);
    setDialogPageIndex(0);
    dialogPagesCallbackRef.current = null;
    setDialogText(text);
    setDialogTitle(title || "");
  }, []);

  // Multi-page dialog: show pages sequentially, call onDone after last page
  const showMultiPageDialog = useCallback((pages: string[], title: string, onDone?: () => void) => {
    setDialogPages(pages);
    setDialogPageIndex(0);
    dialogPagesCallbackRef.current = onDone || null;
    setDialogText(pages[0]);
    setDialogTitle(title);
  }, []);

  const closeDialog = useCallback(() => {
    // If multi-page, advance to next page
    if (dialogPages.length > 0) {
      const nextIdx = dialogPageIndex + 1;
      if (nextIdx < dialogPages.length) {
        setDialogPageIndex(nextIdx);
        setDialogText(dialogPages[nextIdx]);
        return; // Don't close yet
      }
      // All pages shown - invoke callback
      const cb = dialogPagesCallbackRef.current;
      setDialogPages([]);
      setDialogPageIndex(0);
      dialogPagesCallbackRef.current = null;
      setDialogText(null);
      setDialogTitle("");
      if (cb) cb();
      return;
    }
    setDialogText(null);
    setDialogTitle("");
  }, [dialogPages, dialogPageIndex]);

  const handleMessage = useCallback((text: string, title?: string) => {
    showDialog(text, title);
  }, [showDialog]);

  const handleTriggered = useCallback((target: Interactable) => {
    setLastTarget(target);
    if (target.kind === "safe") {
      if (!target.consumed) {
        // First time: show password UI
        setSafeOpen(target.id);
        setSafeInput("");
        setSafeError(false);
      } else if (target.id === "safe_master") {
        // Already opened: re-read the letter directly
        showMultiPageDialog(LETTER_PAGES, "张晓红的遗书");
      }
    }
  }, [showMultiPageDialog]);

  const handleFail = useCallback((reason: string) => {
    // Guard against multiple calls (stealth may fire repeatedly)
    if (discoveryActiveRef.current || gameStateRef.current !== "main_gameplay") return;

    setDiscoveryActive(true);
    setDiscoveryReason(reason);

    // Determine which court segment to show
    const engine = gameSceneRef.current?.getEngine();
    const ctx: CourtTriggerContext = {
      failCount: courtProgressRef.current.failCount,
      hasItem: (id: string) => engine?.inventory.hasItem(id) ?? false,
      hasInvestigated: (id: string) => engine?.inventory.hasInvestigated(id) ?? false,
      hasOpenedSafe2: courtProgressRef.current.hasOpenedSafe2,
    };
    const segId = selectFailureSegment(ctx);
    setCourtSegmentId(segId);

    // Show "你被发现了" text for 1.2s, then smoothly transition to court
    // Keep discoveryActive true during fade so game stays paused; clear it when state changes
    setTimeout(() => {
      setDiscoveryReason("");
      transitionTo("court_failure");
      // Clear discoveryActive after a tick so the fade overlay hides the canvas first
      setTimeout(() => setDiscoveryActive(false), 50);
    }, 1200);
  }, [transitionTo]);

  const handleStealthUpdate = useCallback((calm: number) => {
    setCalmValue(calm);
  }, []);

  const handleInventoryUpdate = useCallback((items: string[]) => {
    setInventoryItems([...items]);
  }, []);

  const handleSuccess = useCallback(() => {
    setCourtSegmentId("court_end_01_steal_shoes");
    transitionTo("court_success");
  }, [transitionTo]);

  const handleKillLiQing = useCallback(() => {
    setCourtSegmentId("court_end_02_kill_liqing");
    transitionTo("court_success");
  }, [transitionTo]);

  const handleTimeUpdate = useCallback((formattedTime: string) => {
    setGameTime(formattedTime);
  }, []);

  const handleItemPickupToast = useCallback((itemName: string) => {
    setPickupToast(itemName);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setPickupToast(null), 2500);
  }, []);

  const handleHidingChange = useCallback((hiding: boolean) => {
    setIsHiding(hiding);
  }, []);

  const handlePuzzleComplete = useCallback(() => {
    if (gameState !== "main_gameplay") return;
    gameSceneRef.current?.addCalm(1.0);
  }, [gameState]);

  const handlePuzzleSkip = useCallback(() => {
    if (gameState !== "main_gameplay") return;
    // T key skip costs -0.3 calm
    gameSceneRef.current?.addCalm(-0.3);
  }, [gameState]);

  const handleAddCalmDebug = useCallback(() => {
    gameSceneRef.current?.addCalm(1.0);
  }, []);

  // Track which ending was reached for the prototype_ended screen
  const endingTypeRef = useRef<"steal_shoes" | "kill_liqing_truth" | "kill_liqing_silence">("steal_shoes");

  // Court scene completion handlers
  const handleCourtComplete = useCallback(() => {
    if (gameState === "court_opening") {
      transitionTo("main_gameplay");
    } else if (gameState === "court_failure") {
      courtProgressRef.current.failCount++;
      const engine = gameSceneRef.current?.getEngine();
      if (engine) {
        engine.resetRun();
      } else {
        // GameScene is unmounted during court scenes, so reset shared state directly
        resetSharedGameState();
      }
      // Reset player and NPC animation states
      resetPlayerAnim();
      resetAllNpcAnims();
      setDialogText(null);
      setDialogTitle("");
      setSafeOpen(null);
      setSafeInput("");
      setSafeError(false);
      setCalmValue(5.0);
      setInventoryItems([]);
      setGameTime("02:00");
      setPickupToast(null);
      setIsHiding(false);
      transitionTo("main_gameplay");
    } else if (gameState === "court_success") {
      // Ending 2 (kill Li Qing): after the 21-line segment, show player choice
      if (courtSegmentId === "court_end_02_kill_liqing") {
        // Directly switch to choice state (no fade, same scene stays mounted)
        setGameState("court_end_choice");
      } else {
        // Ending 1 (steal shoes): go directly to prototype ended
        endingTypeRef.current = "steal_shoes";
        transitionTo("prototype_ended");
      }
    } else if (gameState === "court_final_segment") {
      // After choice A or B finishes, go to prototype ended
      if (courtSegmentId === "court_final_choice_tell_truth") {
        endingTypeRef.current = "kill_liqing_truth";
      } else {
        endingTypeRef.current = "kill_liqing_silence";
      }
      transitionTo("prototype_ended");
    }
  }, [gameState, courtSegmentId, transitionTo]);

  // Handle ending 2 choice
  const handleEndingChoice = useCallback((choice: "tell_truth" | "silence") => {
    const segId: CourtSegmentId = choice === "tell_truth"
      ? "court_final_choice_tell_truth"
      : "court_final_choice_silence";
    setCourtSegmentId(segId);
    setGameState("court_final_segment");
  }, []);

  // Safe UI handlers

  const handleSafeSubmit = useCallback(() => {
    if (!safeOpen) return;
    const engine = gameSceneRef.current?.getEngine();
    if (!engine) return;
    const success = engine.submitSafePassword(safeOpen, safeInput);
    if (success) {
      if (safeOpen === "safe_south_bedroom") {
        courtProgressRef.current.hasOpenedSafe2 = true;
      }
      const currentSafe = safeOpen;
      setSafeOpen(null);
      setSafeInput("");
      setSafeError(false);

      if (currentSafe === "safe_master") {
        // Show the 10-page letter, then give key
        showMultiPageDialog(LETTER_PAGES, "张晓红的遗书", () => {
          // After reading all pages, give the bedroom key
          const eng = gameSceneRef.current?.getEngine();
          if (eng) {
            eng.inventory.addItem("li_ying_bedroom_key");
            eng.bus.emit("InventoryChanged", { items: eng.inventory.getItems() });
            eng.bus.emit("ItemPickupToast", { itemName: "李颖卧室钥匙" });
          }
        });
      }
      // For non-master safes, the engine already emits ShowMessage with the
      // detailed safe message, so no additional showDialog call is needed.
    } else {
      setSafeError(true);
    }
  }, [safeOpen, safeInput, showDialog, showMultiPageDialog]);

  const closeSafe = useCallback(() => {
    setSafeOpen(null);
    setSafeInput("");
    setSafeError(false);
  }, []);

  // Key handling for dialog close (E and Esc), safe, movement closes dialog, and G-key coffee
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (gameState !== "main_gameplay") return;

      // WASD/Arrow movement keys: close dialog if open
      const moveKeys = ["w", "W", "a", "A", "s", "S", "d", "D", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
      if (moveKeys.includes(e.key) && dialogText) {
        closeDialog();
        // Don't prevent default - let movement proceed
      }

      // E key: close dialog OR interact (handled in GameScene)
      if (e.key === "e" || e.key === "E") {
        if (dialogText) {
          e.preventDefault();
          closeDialog();
          return;
        }
      }

      if (e.key === "Escape") {
        if (safeOpen) { e.preventDefault(); closeSafe(); }
        else if (dialogText) { e.preventDefault(); closeDialog(); }
      }
      if (e.key === "Enter" && safeOpen) { e.preventDefault(); handleSafeSubmit(); }

      // G key: use coffee
      if (e.key === "g" || e.key === "G") {
        e.preventDefault();
        const engine = gameSceneRef.current?.getEngine();
        if (engine) {
          engine.useCoffee();
        }
      }

      // K key: debug unlock all doors
      if (e.key === "k" || e.key === "K") {
        e.preventDefault();
        const engine = gameSceneRef.current?.getEngine();
        if (engine) {
          engine.debugUnlockAllDoors();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialogText, closeDialog, safeOpen, closeSafe, handleSafeSubmit, gameState]);

  // Dialog does NOT pause time/movement - only safe UI pauses
  const isPaused = gameState !== "main_gameplay" || safeOpen !== null || discoveryActive;
  const isIntro = gameState === "game_intro";
  const isCourtScene = gameState === "court_opening" || gameState === "court_failure" || gameState === "court_success" || gameState === "court_end_choice" || gameState === "court_final_segment";
  const isEnded = gameState === "prototype_ended";



  void lastTarget;

  const handleResourcesLoaded = useCallback(() => {
    setResourcesLoaded(true);
  }, []);

  // Show loading screen until all resources are preloaded
  if (!resourcesLoaded) {
    return <ResourceLoader onComplete={handleResourcesLoaded} />;
  }

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-slate-950 p-3">
      <div
        className="relative flex w-full max-w-[1600px] flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60 shadow-2xl"
        style={{ aspectRatio: "16 / 9" }}
      >
        {/* Fade overlay */}
        {(fadeOut || fadeIn) && (
          <div
            className="pointer-events-none absolute inset-0 z-50 bg-black"
            style={{
              animation: fadeOut ? "fadeToBlack 0.6s ease-in forwards" : "fadeFromBlack 0.6s ease-out forwards",
            }}
          />
        )}

        {/* Game intro screen */}
        {isIntro && (
          <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
            <div className="relative z-10 flex flex-col items-center text-center px-8">
              <h1 className="text-5xl font-bold text-slate-100 tracking-wider mb-4 drop-shadow-lg">
                一场审判
              </h1>
              <h2 className="text-2xl text-amber-300/90 font-medium mb-6 drop-shadow">
                如犯人所述
              </h2>
              <div className="max-w-md text-sm text-slate-300/80 leading-relaxed mb-8 space-y-2">
                <p>深夜你潜入别人的家，只为寻找一双异色帆布鞋。</p>
              </div>
              <div className="text-xs text-slate-500 mb-6 space-y-1">
                <p>WASD 移动 · E 互动 · G 使用物品</p>
                <p>保持安静，小心声音脉冲暴露你的位置</p>
              </div>
              <button
                onClick={() => transitionTo("court_opening")}
                className="px-8 py-3 bg-amber-500/90 hover:bg-amber-400 text-slate-900 font-bold text-lg rounded-lg shadow-lg hover:shadow-amber-500/30 transition-all duration-200 hover:scale-105"
              >
                开始游戏
              </button>
            </div>
            {/* Decorative elements */}
            <div className="absolute inset-0 pointer-events-none opacity-20">
              <div className="absolute top-1/4 left-1/4 w-32 h-32 bg-amber-500/10 rounded-full blur-3xl" />
              <div className="absolute bottom-1/3 right-1/4 w-40 h-40 bg-slate-500/10 rounded-full blur-3xl" />
            </div>
          </div>
        )}

        {/* Court scenes */}
        {isCourtScene && (
          <CourtScene
            segmentId={courtSegmentId}
            onComplete={handleCourtComplete}
            onChoice={gameState === "court_end_choice" ? handleEndingChoice : undefined}
            showChoice={gameState === "court_end_choice"}
          />
        )}

        {/* Prototype ended screen */}
        {isEnded && (
          <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden">
            {/* Background CG image */}
            <img
              src={
                endingTypeRef.current === "steal_shoes"
                  ? "/assets/endings/ending1-shoes.png"
                  : endingTypeRef.current === "kill_liqing_truth"
                    ? "/assets/endings/ending2-a.png"
                    : "/assets/endings/ending2-b.png"
              }
              alt="ending background"
              className="absolute inset-0 h-full w-full object-cover"
            />
            {/* Dark overlay for text readability */}
            <div className="absolute inset-0 bg-black/50" />
            {/* Text content */}
            <div className="relative z-10 text-center px-8">
              {endingTypeRef.current === "steal_shoes" && (
                <>
                  <div className="mb-2 text-3xl font-bold text-emerald-300 drop-shadow-lg">恭喜你完成结局一：异色帆布鞋</div>
                  <div className="mt-2 text-base text-slate-200 drop-shadow-md">没人有死亡，只是多了一个跟踪狂，和一段被撬动的回忆</div>
                </>
              )}
              {endingTypeRef.current === "kill_liqing_truth" && (
                <>
                  <div className="mb-2 text-3xl font-bold text-red-300 drop-shadow-lg">恭喜你完成结局二·A：裂缝</div>
                  <div className="mt-2 text-base text-slate-200 drop-shadow-md">判决没有因为陈述改变一个字。但也许在很远的地方，替另一个人敲开了一道细小的裂缝。</div>
                </>
              )}
              {endingTypeRef.current === "kill_liqing_silence" && (
                <>
                  <div className="mb-2 text-3xl font-bold text-slate-300 drop-shadow-lg">恭喜你完成结局二·B：无言</div>
                  <div className="mt-2 text-base text-slate-200 drop-shadow-md">你带走的不只是一条命，也许还有她知道真相的最后一次机会。那双鞋原本应该带她走向很远的地方。</div>
                </>
              )}
              <div className="mt-6 text-xs text-slate-400 drop-shadow">失败次数: {courtProgressRef.current.failCount}</div>
              <button
                onClick={() => transitionTo("game_intro")}
                className="mt-8 px-6 py-2.5 bg-slate-700/80 hover:bg-slate-600 text-slate-200 font-medium text-sm rounded-lg shadow-md hover:shadow-lg transition-all duration-200 hover:scale-105 border border-slate-600/50"
              >
                重新开始
              </button>
            </div>
          </div>
        )}

        {/* Main gameplay UI */}
        {!isIntro && !isCourtScene && !isEnded && (
          <>
            {/* Title bar */}
            <div className="flex items-center justify-between px-4 py-2">
              <h1 className="text-lg font-bold tracking-wide text-slate-200">
                一场审判 · 潜行解谜
                <span className="ml-2 rounded bg-slate-700 px-2 py-0.5 text-xs font-normal text-slate-300">完整原型</span>
              </h1>
              <div className="flex items-center gap-3">
                <span className="rounded bg-indigo-900/60 px-2 py-0.5 text-xs font-mono text-indigo-200">{gameTime}</span>
                {isHiding && <span className="rounded bg-yellow-900/60 px-2 py-0.5 text-xs text-yellow-200">🫣 躲藏中</span>}
                <span className="text-xs text-slate-400">失败: {courtProgressRef.current.failCount}</span>
                <button
                  onClick={() => setDebugLabels(prev => !prev)}
                  className={`rounded px-2 py-0.5 text-xs font-mono transition-colors ${debugLabels ? "bg-green-700/80 text-green-100" : "bg-slate-700/60 text-slate-400"}`}
                >
                  {debugLabels ? "🏷️ 标签:开" : "🏷️ 标签:关"}
                </button>
                <button
                  onClick={() => setDebugDarkness(prev => !prev)}
                  className={`rounded px-2 py-0.5 text-xs font-mono transition-colors ${debugDarkness ? "bg-yellow-700/80 text-yellow-100" : "bg-slate-700/60 text-slate-400"}`}
                >
                  {debugDarkness ? "🔦 黑暗:关" : "🔦 黑暗:开"}
                </button>
                <button
                  onClick={() => setDebugGrid(prev => !prev)}
                  className={`rounded px-2 py-0.5 text-xs font-mono transition-colors ${debugGrid ? "bg-blue-700/80 text-blue-100" : "bg-slate-700/60 text-slate-400"}`}
                >
                  {debugGrid ? "📐 网格:开" : "📐 网格:关"}
                </button>
              </div>
            </div>

            {/* Main content: game scene + right panel */}
            <div className="flex flex-1 gap-3 overflow-hidden px-4 pb-2">
              {/* Left column: game canvas + inventory below */}
              <div className="flex flex-1 flex-col gap-2 overflow-hidden">
                {/* Game canvas with dialog overlay */}
                <div className="relative flex-1 overflow-hidden rounded-lg border border-slate-700/60 bg-black">
                  <GameScene
                    ref={gameSceneRef}
                    paused={isPaused}
                    dialogActive={!!dialogText}
                    onMessage={handleMessage}
                    onInteraction={handleTriggered}
                    onFail={handleFail}
                    onStealthUpdate={handleStealthUpdate}
                    onInventoryUpdate={handleInventoryUpdate}
                    onSuccess={handleSuccess}
                    onKillLiQing={handleKillLiQing}
                    onTimeUpdate={handleTimeUpdate}
                    onItemPickupToast={handleItemPickupToast}
                    onHidingChange={handleHidingChange}
                    debugLabels={debugLabels}
                    debugDarkness={debugDarkness}
                    debugGrid={debugGrid}
                  />

                  {/* Dialog box - OVERLAYS the scene (does not squeeze) */}
                  {dialogText && (
                    <div className="absolute inset-x-0 bottom-0 z-20 bg-slate-900/95 border-t border-slate-600 px-5 py-4 backdrop-blur-sm">
                      {dialogTitle && (
                        <div className="mb-1 flex items-center justify-between">
                          <span className="text-xs font-bold text-amber-300">{dialogTitle}</span>
                          {dialogPages.length > 0 && (
                            <span className="text-[10px] text-slate-400">{dialogPageIndex + 1} / {dialogPages.length}</span>
                          )}
                        </div>
                      )}
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-100">{dialogText}</p>
                      <div className="mt-2 text-right text-[10px] text-slate-500">
                        {dialogPages.length > 0 && dialogPageIndex < dialogPages.length - 1
                          ? "E 下一页"
                          : "E / Esc 关闭"}
                      </div>
                    </div>
                  )}

                  {/* Item pickup toast */}
                  {pickupToast && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="animate-bounce rounded-lg border-2 border-yellow-400 bg-yellow-900/90 px-6 py-3 shadow-lg">
                        <span className="text-lg font-bold text-yellow-300">获得: {pickupToast}</span>
                      </div>
                    </div>
                  )}

                  {/* Discovery overlay - plain dark background with text, no flash/flicker */}
                  {discoveryActive && (
                    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80">
                      <span className="text-xl font-bold text-white">你被发现了</span>
                    </div>
                  )}

                  {/* Safe UI overlay */}
                  {safeOpen && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-25">
                      <div className="w-72 rounded-xl border border-slate-600 bg-slate-800/95 p-5 shadow-xl">
                        <div className="mb-3 text-center text-sm font-semibold text-slate-200">输入保险箱密码</div>
                        <input
                          type="text"
                          value={safeInput}
                          onChange={(e) => { setSafeInput(e.target.value); setSafeError(false); }}
                          placeholder="输入密码..."
                          className="mb-3 w-full rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-center text-lg tracking-widest text-white placeholder-slate-500 focus:border-blue-400 focus:outline-none"
                          autoFocus
                        />
                        {safeError && <div className="mb-3 text-center text-sm text-red-400">密码不对</div>}
                        <div className="flex gap-3">
                          <button onClick={closeSafe} className="flex-1 rounded-lg bg-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-600">取消</button>
                          <button onClick={handleSafeSubmit} className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500">确认</button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Inventory panel */}
                <div className="rounded-lg border border-slate-700/60 bg-slate-800/40 px-4 py-2">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-slate-400">物品栏</span>
                    <div className="flex flex-1 flex-wrap gap-1.5">
                      {inventoryItems.length === 0 && (
                        <span className="text-[10px] text-slate-600">（空）</span>
                      )}
                      {inventoryItems.map((itemId, idx) => (
                        <div
                          key={`${itemId}-${idx}`}
                          className="flex items-center justify-center rounded border border-slate-600 bg-slate-700/80 px-2 py-1 text-xs text-slate-200"
                          title={Inventory.getItemName(itemId)}
                        >
                          {Inventory.getItemName(itemId)}
                        </div>
                      ))}
                    </div>
                    <span className="text-[10px] text-slate-500">G 使用咖啡</span>
                  </div>
                </div>
              </div>

              {/* Right column */}
              <div className="flex w-[24%] min-w-[210px] flex-col gap-3 overflow-hidden">
                {/* Flow Puzzle */}
                <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-slate-700/60 bg-slate-800/40 p-2">
                  <FlowPuzzle onComplete={handlePuzzleComplete} onSkip={handlePuzzleSkip} />
                </div>

                {/* Calm value panel */}
                <div className="rounded-lg border border-slate-700/60 bg-slate-800/40 p-3">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-300">冷静值</span>
                    <span className="font-mono text-xs text-indigo-300">{gameTime}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <div className="relative h-3 overflow-hidden rounded-full bg-slate-700/60">
                        <div
                          className="absolute inset-y-0 left-0 rounded-full transition-all duration-300"
                          style={{
                            width: `${(calmValue / 10) * 100}%`,
                            backgroundColor: calmValue > 3 ? "#22c55e" : calmValue > 2 ? "#eab308" : "#ef4444",
                          }}
                        />
                      </div>
                    </div>
                    <span className="min-w-[2.5rem] text-right font-mono text-xs text-slate-200">
                      {calmValue.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Debug panel */}
                <div className="rounded-lg border border-slate-700/60 bg-slate-800/40 p-2">
                  <button
                    onClick={handleAddCalmDebug}
                    className="w-full rounded bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-600 active:bg-emerald-800"
                  >
                    Debug: AddCalm (+1.0)
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom status bar */}
            <div className="flex items-center gap-4 px-4 py-1.5">
              <span className="text-[10px] text-slate-400">
                2秒=1游戏分钟 · 保安每30分钟巡逻 · 管家02:10起夜
              </span>
              <span className="ml-auto text-[10px] text-slate-600">
                红=保安 · 紫=厨师 · 橙=管家 · 青=李青 · 粉=李颖 · F开门 · E互动 · G用咖啡
              </span>
            </div>
          </>
        )}
      </div>

      <style>{`
        @keyframes fadeToBlack {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes fadeFromBlack {
          from { opacity: 1; }
          to { opacity: 0; }
        }
      `}</style>
    </div>
  );
}