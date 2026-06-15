// Module 3: Flow Free 5x5 puzzle component.
// Native pointer events on container for reliable drag tracking.
// All boards are pre-validated solvable. T key skips current puzzle (-0.3 calm).
// Completing a board calls onComplete(). 

import { memo, useCallback, useEffect, useRef, useState } from "react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Cell {
  row: number;
  col: number;
}

interface Endpoint {
  color: string;
  row: number;
  col: number;
}

interface BoardDef {
  id: string;
  size: number;
  endpoints: Endpoint[];
  /** Known solution paths for validation */
  solutions: Record<string, [number, number][]>;
}

// ---------------------------------------------------------------------------
// Colors
// ---------------------------------------------------------------------------

const COLORS: Record<string, string> = {
  R: "#ef4444",
  G: "#22c55e",
  B: "#3b82f6",
  Y: "#eab308",
  P: "#a855f7",
};

const COLOR_NAMES = ["R", "G", "B", "Y", "P"];

// ---------------------------------------------------------------------------
// Board definitions - all pre-validated solvable (each color path is continuous,
// no cell overlaps between colors, all 25 cells covered)
// ---------------------------------------------------------------------------

function validateAndBuild(id: string, colorPaths: Record<string, [number, number][]>): BoardDef {
  const endpoints: Endpoint[] = [];
  const usedCells = new Set<string>();
  
  for (const [color, path] of Object.entries(colorPaths)) {
    if (path.length < 2) throw new Error(`${id}: color ${color} path too short`);
    
    // Check continuity
    for (let i = 1; i < path.length; i++) {
      const dr = Math.abs(path[i][0] - path[i-1][0]);
      const dc = Math.abs(path[i][1] - path[i-1][1]);
      if (!((dr === 1 && dc === 0) || (dr === 0 && dc === 1))) {
        throw new Error(`${id}: color ${color} path not continuous at index ${i}`);
      }
    }
    
    // Check no overlaps
    for (const [r, c] of path) {
      const key = `${r},${c}`;
      if (usedCells.has(key)) throw new Error(`${id}: cell ${key} used by multiple colors`);
      usedCells.add(key);
    }
    
    endpoints.push({ color, row: path[0][0], col: path[0][1] });
    endpoints.push({ color, row: path[path.length - 1][0], col: path[path.length - 1][1] });
  }
  
  // Check all 25 cells covered
  if (usedCells.size !== 25) {
    throw new Error(`${id}: only ${usedCells.size}/25 cells covered`);
  }
  
  return { id, size: 5, endpoints, solutions: colorPaths };
}

// All boards: 5 colors × 5 cells = 25 cells covering the full 5×5 grid.
// Each path is continuous (every consecutive pair is orthogonally adjacent).
const BOARDS: BoardDef[] = [
  // Board 1: horizontal stripes
  validateAndBuild("board_01", {
    R: [[0,0],[0,1],[0,2],[0,3],[0,4]],
    G: [[1,0],[1,1],[1,2],[1,3],[1,4]],
    B: [[2,0],[2,1],[2,2],[2,3],[2,4]],
    Y: [[3,0],[3,1],[3,2],[3,3],[3,4]],
    P: [[4,0],[4,1],[4,2],[4,3],[4,4]],
  }),
  // Board 2: vertical stripes
  validateAndBuild("board_02", {
    R: [[0,0],[1,0],[2,0],[3,0],[4,0]],
    G: [[0,1],[1,1],[2,1],[3,1],[4,1]],
    B: [[0,2],[1,2],[2,2],[3,2],[4,2]],
    Y: [[0,3],[1,3],[2,3],[3,3],[4,3]],
    P: [[0,4],[1,4],[2,4],[3,4],[4,4]],
  }),
  // Board 3: spiral-ish
  validateAndBuild("board_03", {
    R: [[0,0],[0,1],[0,2],[0,3],[0,4]],
    G: [[1,4],[2,4],[3,4],[4,4],[4,3]],
    B: [[1,0],[1,1],[1,2],[1,3],[2,3]],
    Y: [[2,0],[2,1],[2,2],[3,2],[3,3]],
    P: [[3,1],[3,0],[4,0],[4,1],[4,2]],
  }),
  // Board 4: zigzag blocks
  validateAndBuild("board_04", {
    R: [[0,0],[0,1],[1,1],[1,0],[2,0]],
    G: [[0,2],[0,3],[0,4],[1,4],[1,3]],
    B: [[1,2],[2,2],[2,1],[3,1],[3,0]],
    Y: [[2,3],[2,4],[3,4],[3,3],[3,2]],
    P: [[4,0],[4,1],[4,2],[4,3],[4,4]],
  }),
  // Board 5: snake rows (alternating direction)
  validateAndBuild("board_05", {
    R: [[0,0],[0,1],[0,2],[0,3],[0,4]],
    G: [[1,4],[1,3],[1,2],[1,1],[1,0]],
    B: [[2,0],[2,1],[2,2],[2,3],[2,4]],
    Y: [[3,4],[3,3],[3,2],[3,1],[3,0]],
    P: [[4,0],[4,1],[4,2],[4,3],[4,4]],
  }),
  // Board 6: interlocked L-shapes
  validateAndBuild("board_06", {
    R: [[0,0],[0,1],[0,2],[0,3],[0,4]],
    G: [[1,0],[1,1],[2,1],[2,0],[3,0]],
    B: [[1,2],[1,3],[1,4],[2,4],[2,3]],
    Y: [[2,2],[3,2],[3,1],[4,1],[4,0]],
    P: [[3,3],[3,4],[4,4],[4,3],[4,2]],
  }),
  // Board 7: mixed
  validateAndBuild("board_07", {
    R: [[0,0],[1,0],[2,0],[3,0],[4,0]],
    G: [[0,1],[0,2],[1,2],[1,1],[2,1]],
    B: [[0,3],[0,4],[1,4],[1,3],[2,3]],
    Y: [[2,2],[3,2],[3,1],[4,1],[4,2]],
    P: [[2,4],[3,4],[3,3],[4,3],[4,4]],
  }),
  // Board 8: zigzag rows
  validateAndBuild("board_08", {
    R: [[0,0],[0,1],[0,2],[0,3],[0,4]],
    G: [[1,0],[1,1],[1,2],[1,3],[1,4]],
    B: [[2,4],[2,3],[2,2],[2,1],[2,0]],
    Y: [[3,0],[3,1],[3,2],[3,3],[3,4]],
    P: [[4,4],[4,3],[4,2],[4,1],[4,0]],
  }),
  // Board 9: L-blocks
  validateAndBuild("board_09", {
    R: [[0,0],[0,1],[0,2],[1,2],[1,1]],
    G: [[0,3],[0,4],[1,4],[1,3],[2,3]],
    B: [[1,0],[2,0],[2,1],[2,2],[3,2]],
    Y: [[2,4],[3,4],[3,3],[4,3],[4,4]],
    P: [[3,1],[3,0],[4,0],[4,1],[4,2]],
  }),
  // Board 10: blocks
  validateAndBuild("board_10", {
    R: [[0,0],[1,0],[1,1],[0,1],[0,2]],
    G: [[0,3],[0,4],[1,4],[1,3],[1,2]],
    B: [[2,0],[2,1],[2,2],[2,3],[2,4]],
    Y: [[3,0],[4,0],[4,1],[3,1],[3,2]],
    P: [[3,3],[3,4],[4,4],[4,3],[4,2]],
  }),
  // Board 11: cross pattern
  validateAndBuild("board_11", {
    R: [[2,2],[2,1],[3,1],[3,2],[3,3]],
    G: [[2,3],[1,3],[1,2],[1,1],[1,0]],
    B: [[0,0],[0,1],[0,2],[0,3],[0,4]],
    Y: [[1,4],[2,4],[3,4],[4,4],[4,3]],
    P: [[2,0],[3,0],[4,0],[4,1],[4,2]],
  }),
  // Board 12: column-based pattern
  validateAndBuild("board_12", {
    R: [[0,0],[1,0],[2,0],[3,0],[4,0]],
    G: [[0,1],[0,2],[1,2],[1,1],[2,1]],
    B: [[0,3],[0,4],[1,4],[1,3],[2,3]],
    Y: [[2,2],[3,2],[3,1],[4,1],[4,2]],
    P: [[2,4],[3,4],[3,3],[4,3],[4,4]],
  }),
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function cellKey(row: number, col: number): string {
  return `${row},${col}`;
}

function isAdjacent(a: Cell, b: Cell): boolean {
  const dr = Math.abs(a.row - b.row);
  const dc = Math.abs(a.col - b.col);
  return (dr === 1 && dc === 0) || (dr === 0 && dc === 1);
}

function getEndpointAt(board: BoardDef, row: number, col: number): Endpoint | undefined {
  return board.endpoints.find((e) => e.row === row && e.col === col);
}

function isColorComplete(board: BoardDef, color: string, path: Cell[]): boolean {
  if (path.length < 2) return false;
  const eps = board.endpoints.filter((e) => e.color === color);
  if (eps.length !== 2) return false;

  for (let i = 1; i < path.length; i++) {
    if (!isAdjacent(path[i - 1], path[i])) return false;
  }

  const first = path[0];
  const last = path[path.length - 1];
  const ep1 = eps[0];
  const ep2 = eps[1];

  const firstIsEp = (first.row === ep1.row && first.col === ep1.col) ||
                    (first.row === ep2.row && first.col === ep2.col);
  const lastIsEp = (last.row === ep1.row && last.col === ep1.col) ||
                   (last.row === ep2.row && last.col === ep2.col);

  if (!firstIsEp || !lastIsEp) return false;
  if (first.row === last.row && first.col === last.col) return false;
  return true;
}

function getRandomBoardIndex(excludeIndex: number): number {
  let idx = Math.floor(Math.random() * BOARDS.length);
  if (BOARDS.length > 1) {
    while (idx === excludeIndex) {
      idx = Math.floor(Math.random() * BOARDS.length);
    }
  }
  return idx;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface FlowPuzzleProps {
  onComplete: () => void;
  onSkip: () => void;
}

function FlowPuzzle({ onComplete, onSkip }: FlowPuzzleProps) {
  const [boardIndex, setBoardIndex] = useState(() => Math.floor(Math.random() * BOARDS.length));
  const [paths, setPaths] = useState<Map<string, Cell[]>>(new Map());
  const [completedColors, setCompletedColors] = useState<Set<string>>(new Set());
  const [completedCount, setCompletedCount] = useState(0);
  const [showComplete, setShowComplete] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // All mutable state in refs for the native event handler
  const draggingRef = useRef(false);
  const currentColorRef = useRef<string | null>(null);
  const pathsRef = useRef<Map<string, Cell[]>>(new Map());
  const completedColorsRef = useRef<Set<string>>(new Set());
  const boardRef = useRef<BoardDef>(BOARDS[0]);
  const onCompleteRef = useRef(onComplete);
  const onSkipRef = useRef(onSkip);
  const boardIndexRef = useRef(boardIndex);

  onCompleteRef.current = onComplete;
  onSkipRef.current = onSkip;
  boardRef.current = BOARDS[boardIndex % BOARDS.length];
  boardIndexRef.current = boardIndex;

  const board = boardRef.current;

  const resetBoard = useCallback(() => {
    setPaths(new Map());
    setCompletedColors(new Set());
    setShowComplete(false);
    pathsRef.current = new Map();
    completedColorsRef.current = new Set();
    draggingRef.current = false;
    currentColorRef.current = null;
  }, []);

  // Single stable native event listener
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const getCellFromPointer = (e: PointerEvent): Cell | null => {
      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const size = boardRef.current.size;
      const cellW = rect.width / size;
      const cellH = rect.height / size;
      const col = Math.floor(x / cellW);
      const row = Math.floor(y / cellH);
      if (row < 0 || row >= size || col < 0 || col >= size) return null;
      return { row, col };
    };

    const handleDown = (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const cell = getCellFromPointer(e);
      if (!cell) return;

      const currentBoard = boardRef.current;
      const ep = getEndpointAt(currentBoard, cell.row, cell.col);
      if (!ep) return;

      if (completedColorsRef.current.has(ep.color)) return;

      currentColorRef.current = ep.color;
      draggingRef.current = true;

      const newPaths = new Map(pathsRef.current);
      newPaths.set(ep.color, [cell]);
      pathsRef.current = newPaths;
      setPaths(newPaths);

      container.setPointerCapture(e.pointerId);
    };

    const handleMove = (e: PointerEvent) => {
      if (!draggingRef.current || !currentColorRef.current) return;
      e.preventDefault();

      const cell = getCellFromPointer(e);
      if (!cell) return;

      const color = currentColorRef.current;
      const currentPath = pathsRef.current.get(color) || [];
      if (currentPath.length === 0) return;

      const last = currentPath[currentPath.length - 1];
      if (last.row === cell.row && last.col === cell.col) return;
      if (!isAdjacent(last, cell)) return;

      // Check if cell is occupied by a completed color
      const key = cellKey(cell.row, cell.col);
      for (const [c, p] of pathsRef.current.entries()) {
        if (c === color) continue;
        if (completedColorsRef.current.has(c)) {
          if (p.some((pc) => cellKey(pc.row, pc.col) === key)) return;
        }
      }

      // Check if backtracking
      if (currentPath.length >= 2) {
        const prev = currentPath[currentPath.length - 2];
        if (prev.row === cell.row && prev.col === cell.col) {
          const newPaths = new Map(pathsRef.current);
          const p = [...(newPaths.get(color) || [])];
          p.pop();
          newPaths.set(color, p);
          pathsRef.current = newPaths;
          setPaths(newPaths);
          return;
        }
      }

      // Check if cell already in our path (loop)
      if (currentPath.some((pc) => pc.row === cell.row && pc.col === cell.col)) return;

      // Remove other non-completed color paths that occupy this cell
      const newPaths = new Map(pathsRef.current);
      for (const [c, p] of newPaths.entries()) {
        if (c === color) continue;
        if (completedColorsRef.current.has(c)) continue;
        const idx = p.findIndex((pc) => cellKey(pc.row, pc.col) === key);
        if (idx >= 0) {
          newPaths.set(c, p.slice(0, idx));
        }
      }
      const p = [...(newPaths.get(color) || [])];
      p.push(cell);
      newPaths.set(color, p);
      pathsRef.current = newPaths;
      setPaths(newPaths);
    };

    const handleUp = () => {
      if (!draggingRef.current || !currentColorRef.current) return;
      draggingRef.current = false;

      const color = currentColorRef.current;
      const path = pathsRef.current.get(color) || [];
      const currentBoard = boardRef.current;

      if (isColorComplete(currentBoard, color, path)) {
        // Path is complete - lock it
        const newCompleted = new Set(completedColorsRef.current);
        newCompleted.add(color);
        completedColorsRef.current = newCompleted;
        setCompletedColors(newCompleted);

        // Check if all colors complete
        if (newCompleted.size === COLOR_NAMES.length) {
          setShowComplete(true);
          setCompletedCount((c) => c + 1);
          setTimeout(() => {
            onCompleteRef.current();
            const nextIdx = getRandomBoardIndex(boardIndexRef.current);
            setBoardIndex(nextIdx);
          }, 1000);
        }
      } else {
        // Path is NOT complete - clear it (must complete in one stroke)
        const newPaths = new Map(pathsRef.current);
        newPaths.delete(color);
        pathsRef.current = newPaths;
        setPaths(newPaths);
      }

      currentColorRef.current = null;
    };

    container.addEventListener("pointerdown", handleDown);
    container.addEventListener("pointermove", handleMove);
    container.addEventListener("pointerup", handleUp);
    container.addEventListener("pointercancel", handleUp);

    return () => {
      container.removeEventListener("pointerdown", handleDown);
      container.removeEventListener("pointermove", handleMove);
      container.removeEventListener("pointerup", handleUp);
      container.removeEventListener("pointercancel", handleUp);
    };
  }, []);

  // Reset board when boardIndex changes
  const prevBoardIndexRef = useRef(boardIndex);
  useEffect(() => {
    if (boardIndex !== prevBoardIndexRef.current) {
      prevBoardIndexRef.current = boardIndex;
      resetBoard();
    }
  }, [boardIndex, resetBoard]);

  // Keyboard shortcuts: R to reset, T to skip
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "r" || e.key === "R") {
        resetBoard();
      }
      if (e.key === "t" || e.key === "T") {
        // Skip current puzzle: costs -0.3 calm, load next board
        onSkipRef.current();
        setCompletedCount((c) => c + 1);
        const nextIdx = getRandomBoardIndex(boardIndexRef.current);
        setBoardIndex(nextIdx);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [resetBoard]);

  const cellSize = 100 / board.size;

  return (
    <div className="flex flex-col items-center gap-2 p-2">
      <div className="text-xs text-slate-400 flex justify-between w-full px-1">
        <span>连线谜题</span>
        <span>已完成: {completedCount}</span>
      </div>
      <div
        ref={containerRef}
        className="relative bg-slate-900 border border-slate-700 rounded select-none"
        style={{ width: "100%", aspectRatio: "1 / 1", maxWidth: "320px", touchAction: "none" }}
      >
        {/* Grid lines + paths */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ zIndex: 1 }}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {Array.from({ length: board.size + 1 }).map((_, i) => {
            const pos = (i / board.size) * 100;
            return (
              <line
                key={`h${i}`}
                x1={0}
                y1={pos}
                x2={100}
                y2={pos}
                stroke="#334155"
                strokeWidth="0.5"
              />
            );
          })}
          {Array.from({ length: board.size + 1 }).map((_, i) => {
            const pos = (i / board.size) * 100;
            return (
              <line
                key={`v${i}`}
                x1={pos}
                y1={0}
                x2={pos}
                y2={100}
                stroke="#334155"
                strokeWidth="0.5"
              />
            );
          })}

          {/* Draw paths */}
          {Array.from(paths.entries()).map(([color, path]) => {
            if (path.length < 2) return null;
            const points = path.map(
              (c) => `${(c.col + 0.5) * cellSize},${(c.row + 0.5) * cellSize}`
            );
            return (
              <polyline
                key={color}
                points={points.join(" ")}
                fill="none"
                stroke={COLORS[color]}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={completedColors.has(color) ? 0.9 : 0.7}
              />
            );
          })}

          {/* Draw filled cells along paths */}
          {Array.from(paths.entries()).map(([color, path]) =>
            path.map((c, ci) => (
              <rect
                key={`${color}-${ci}`}
                x={(c.col / board.size) * 100 + 1}
                y={(c.row / board.size) * 100 + 1}
                width={cellSize - 2}
                height={cellSize - 2}
                rx={2}
                fill={COLORS[color]}
                opacity={completedColors.has(color) ? 0.4 : 0.25}
              />
            ))
          )}
        </svg>

        {/* Endpoints */}
        {board.endpoints.map((ep, i) => (
          <div
            key={i}
            className="absolute pointer-events-none"
            style={{
              zIndex: 2,
              width: `${cellSize}%`,
              height: `${cellSize}%`,
              left: `${(ep.col / board.size) * 100}%`,
              top: `${(ep.row / board.size) * 100}%`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              className="rounded-full"
              style={{
                width: "60%",
                height: "60%",
                backgroundColor: COLORS[ep.color],
                border: `2px solid ${completedColors.has(ep.color) ? "#fff" : COLORS[ep.color]}`,
                boxShadow: `0 0 4px ${COLORS[ep.color]}`,
              }}
            />
          </div>
        ))}

        {/* Completion overlay */}
        {showComplete && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded" style={{ zIndex: 10 }}>
            <span className="text-green-400 font-bold text-lg">✓ 完成!</span>
          </div>
        )}
      </div>
      <div className="text-[10px] text-slate-500">拖拽连接同色端点 | R重置 | T跳过(-0.3冷静)</div>
    </div>
  );
}

export default memo(FlowPuzzle);