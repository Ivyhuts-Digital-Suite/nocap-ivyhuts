"use client";
import { animate, motion, useMotionValue, useTransform, type MotionValue } from "framer-motion";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ReaderContext, useReader } from "./context";

import { BEND, JOINTS, cumAngle, edgeX, rad, type Dir, type MotionMode } from "@/lib/pageturn";
const PERSPECTIVE = 2400;
const CAST_W = 144;
export { JOINTS, BEND, cumAngle, edgeX };
export type { Dir, MotionMode };

export interface PageTurnProps {
  currentPage: ReactNode;
  nextPage: ReactNode | null;
  direction: Dir;
  turnKey: number;
  onTurnComplete: (dir: Dir) => void;
  getAdjacent: (dir: Dir) => ReactNode | null;
  onTurnStart?: (dir: Dir) => void;
  onTurnCancel?: () => void;
  onRequestTurn: (dir: Dir) => void;
  duration?: number;
  motionMode: MotionMode;
  topInset?: number;
}

function Inert({ children, W }: { children: ReactNode; W?: number }) {
  const ctx = useReader();
  return (
    <ReaderContext.Provider value={{ ...ctx, inert: true }}>
      <div inert aria-hidden="true" className="is-inert" style={W ? { width: W } : undefined}>{children}</div>
    </ReaderContext.Provider>
  );
}

function Seg({ i, W, H, node, prog }: { i: number; W: number; H: number; node: ReactNode; prog: MotionValue<number> }) {
  const segW = (JOINTS[i + 1] - JOINTS[i]) * W;
  const rel = useTransform(prog, (p) => (i === 0 ? -180 * p : -BEND[i] * Math.sin(Math.PI * p)));
  const frontOp = useTransform(prog, (p) => (Math.abs(cumAngle(i, p)) < 90 ? 1 : 0));
  const backOp = useTransform(frontOp, (v) => 1 - v);
  const shade = useTransform(prog, (p) => 0.42 * Math.abs(Math.sin(rad(cumAngle(i, p)))));
  const sheen = useTransform(prog, (p) => Math.max(0, Math.sin(rad(-cumAngle(i, p) - 18))) * 0.28 * (Math.abs(cumAngle(i, p)) < 90 ? 1 : 0));
  return (
    <motion.div className="turn-seg" style={{ left: 0, width: segW, height: H, rotateY: rel, transformStyle: "preserve-3d", overflow: "visible", transformOrigin: "left center" }}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
        <motion.div style={{ position: "absolute", inset: 0, opacity: frontOp, background: "var(--paper)" }}>
          <div style={{ position: "absolute", left: -JOINTS[i] * W, top: 0, width: W }}><Inert W={W}>{node}</Inert></div>
          <motion.div className="turn-shade" style={{ background: "rgb(var(--turn-shade))", opacity: shade }} />
          <motion.div className="turn-shade" style={{ background: "linear-gradient(100deg, transparent 20%, rgba(255,250,235,.9) 50%, transparent 80%)", opacity: sheen }} />
        </motion.div>
        <motion.div style={{ position: "absolute", inset: 0, opacity: backOp, background: "var(--paper-back)" }}>
          <div className="paper" style={{ position: "absolute", inset: 0 }} />
          <motion.div className="turn-shade" style={{ background: "rgb(var(--turn-shade))", opacity: shade }} />
        </motion.div>
      </div>
      {i < JOINTS.length - 2 && (
        <div style={{ position: "absolute", left: segW, top: 0, width: 0, height: H, transformStyle: "preserve-3d" }}>
          <Seg i={i + 1} W={W} H={H} node={node} prog={prog} />
        </div>
      )}
    </motion.div>
  );
}

function TurnLayer({ W, H, node, prog }: { W: number; H: number; node: ReactNode; prog: MotionValue<number> }) {
  const castX = useTransform(prog, (p) => edgeX(W, p));
  const castOp = useTransform(prog, (p) => Math.min(1, Math.sin(Math.PI * p) * 1.4) * 0.9);
  return (
    <div className="turn-layer" style={{ perspective: PERSPECTIVE, perspectiveOrigin: "30% 50%", overflow: "hidden" }} aria-hidden="true">
      <motion.div className="turn-cast" style={{ left: 0, x: castX, opacity: castOp }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: H, transformStyle: "preserve-3d" }}>
        <Seg i={0} W={W} H={H} node={node} prog={prog} />
      </div>
    </div>
  );
}

interface Active { dir: Dir; adj: ReactNode }

export function PageTurn(props: PageTurnProps) {
  const { currentPage, nextPage, direction, turnKey, onTurnComplete, getAdjacent, onTurnStart, onTurnCancel, onRequestTurn, duration = 1.05, motionMode } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0);
  const [H, setH] = useState(0);
  const [active, setActive] = useState<Active | null>(null);
  const prog = useMotionValue(0);
  const fade = useMotionValue(0);
  const fadeInv = useTransform(fade, (f) => 1 - f);
  const [held, setHeld] = useState(0);
  const autoRun = useRef(false);
  const busy = useRef(false);
  const drag = useRef<{ id: number; dir: Dir; x0: number; y0: number; t0: number; lastX: number; lastT: number; started: boolean; touch: boolean } | null>(null);

  useLayoutEffect(() => {
    const root = rootRef.current, content = contentRef.current;
    if (!root || !content) return;
    const ro = new ResizeObserver(() => { setW(root.clientWidth); setH(content.offsetHeight); });
    ro.observe(root); ro.observe(content);
    setW(root.clientWidth); setH(content.offsetHeight);
    return () => ro.disconnect();
  }, [active]);

  const ease = [0.4, 0, 0.12, 1] as const;

  const finish = useCallback((dir: Dir, from?: number) => {
    const target = dir > 0 ? 1 : 0;
    const cur = from ?? prog.get();
    const d = duration * Math.max(0.35, Math.abs(target - cur));
    const done = () => { busy.current = false; onTurnComplete(dir); setActive(null); prog.set(0); fade.set(0); };
    if (motionMode === "reduced") { animate(fade, 1, { duration: 0.28, ease: "easeOut", onComplete: done }); return; }
    animate(prog, target, { duration: d, ease: [...ease], onComplete: done });
  }, [duration, motionMode, onTurnComplete, prog, fade]);

  const cancel = useCallback((dir: Dir) => {
    const target = dir > 0 ? 0 : 1;
    animate(prog, target, { duration: 0.38, ease: "easeOut", onComplete: () => { busy.current = false; setActive(null); prog.set(0); onTurnCancel?.(); } });
  }, [onTurnCancel, prog]);

  const begin = useCallback((dir: Dir, adj: ReactNode, auto: boolean) => {
    if (busy.current) return false;
    busy.current = true; autoRun.current = auto;
    prog.set(dir > 0 ? 0 : 1); fade.set(0);
    onTurnStart?.(dir);
    setHeld(contentRef.current?.offsetHeight ?? 0);
    setActive({ dir, adj });
    return true;
  }, [onTurnStart, prog, fade]);

  // Programmatic turns (keyboard, buttons): parent bumps turnKey.
  const lastKey = useRef(turnKey);
  useEffect(() => {
    if (turnKey === lastKey.current) return;
    lastKey.current = turnKey;
    if (nextPage == null) return;
    if (motionMode === "off") { onTurnComplete(direction); return; }
    begin(direction, nextPage, true);
  }, [turnKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (active && autoRun.current) { autoRun.current = false; requestAnimationFrame(() => finish(active.dir, active.dir > 0 ? 0 : 1)); }
  }, [active, finish]);

  // Pointer: mouse drag from the page edges, touch swipe anywhere.
  const onPointerDown = (e: React.PointerEvent, edge?: Dir) => {
    if (busy.current || motionMode === "off") { if (edge && motionMode === "off") return; }
    const touch = e.pointerType === "touch";
    if (!touch && !edge) return;
    drag.current = { id: e.pointerId, dir: edge ?? 1, x0: e.clientX, y0: e.clientY, t0: performance.now(), lastX: e.clientX, lastT: performance.now(), started: false, touch };
    if (edge) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d || e.pointerId !== d.id || !W) return;
    const dx = e.clientX - d.x0, dy = e.clientY - d.y0;
    if (!d.started) {
      if (Math.abs(dx) < 8) return;
      if (d.touch) { if (Math.abs(dy) > Math.abs(dx)) { drag.current = null; return; } d.dir = dx < 0 ? 1 : -1; }
      else if ((d.dir > 0 && dx > 0) || (d.dir < 0 && dx < 0)) return;
      const adj = getAdjacent(d.dir);
      if (adj == null || motionMode === "off" || motionMode === "reduced") { if (adj == null) drag.current = null; return; }
      if (!begin(d.dir, adj, false)) { drag.current = null; return; }
      d.started = true;
    }
    const span = W * 0.8;
    const p = d.dir > 0 ? Math.min(1, Math.max(0, -dx / span)) : Math.min(1, Math.max(0, 1 - dx / span));
    prog.set(p);
    d.lastX = e.clientX; d.lastT = performance.now();
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current; if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (!d.started) { if (!d.touch && Math.abs(e.clientX - d.x0) < 8 && Math.abs(e.clientY - d.y0) < 8) onRequestTurn(d.dir); return; }
    const p = prog.get();
    const v = (e.clientX - d.lastX) / Math.max(1, performance.now() - d.lastT); // px per ms
    const flick = d.dir > 0 ? v < -0.5 : v > 0.5;
    const pass = d.dir > 0 ? p > 0.3 : p < 0.7;
    if (flick || pass) finish(d.dir, p); else cancel(d.dir);
  };
  const onPointerCancel = (e: React.PointerEvent) => {
    const d = drag.current; if (!d || e.pointerId !== d.id) return;
    drag.current = null; if (d.started) cancel(d.dir);
  };

  const hasNext = getAdjacent(1) != null, hasPrev = getAdjacent(-1) != null;
  const full = motionMode === "full";
  const base: ReactNode = active ? (active.dir > 0 ? active.adj : currentPage) : null;
  const sheet: ReactNode = active ? (active.dir > 0 ? currentPage : active.adj) : null;
  const minH = active ? Math.max(H, held) : undefined;

  return (
    <div
      ref={rootRef} className="turn-root" style={{ touchAction: "pan-y", minHeight: minH }}
      onPointerDown={(e) => onPointerDown(e)} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}
    >
      <div ref={contentRef} className="turn-content">
        {!active && currentPage}
        {active && full && <Inert>{base}</Inert>}
        {active && !full && (
          <div style={{ position: "relative" }}>
            <motion.div style={{ opacity: fadeInv }}><Inert>{currentPage}</Inert></motion.div>
            <motion.div style={{ position: "absolute", inset: 0, opacity: fade }}><Inert>{active.adj}</Inert></motion.div>
          </div>
        )}
      </div>
      {active && full && W > 0 && <TurnLayer W={W} H={Math.max(H, held, 1)} node={sheet} prog={prog} />}
      {hasPrev && !active && <button className="edge-zone edge-zone--l" aria-label="Previous page" onPointerDown={(e) => onPointerDown(e, -1)} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} style={{ touchAction: "none" }} />}
      {hasNext && !active && <button className="edge-zone edge-zone--r" aria-label="Next page" onPointerDown={(e) => onPointerDown(e, 1)} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} style={{ touchAction: "none" }} />}
    </div>
  );
}
