import { useId, type ReactNode } from "react";
import type { Article, Pillar } from "@/lib/types";
import { hashString, mulberry32 } from "@/lib/utils/seeded";

export type Motif = "orbit" | "grid" | "waves" | "skyline" | "globe" | "field" | "columns" | "molecule" | "horizon" | "circuit" | "chart" | "mountain" | "crowd" | "leaf";
export const PILLAR_MOTIF: Record<Pillar, Motif> = { accommodation: "skyline", rental: "grid", "real-estate": "columns", international: "globe", lifestyle: "leaf", company: "orbit" };

type R = () => number;
const INK = "var(--img-ink)";
const f = (n: number) => n.toFixed(1);

function motif(m: Motif, r: R, dots: string, hatch: string): ReactNode {
  switch (m) {
    case "skyline": {
      const bars = Array.from({ length: 11 }, (_, i) => ({ x: 10 + i * 26, w: 20 + r() * 8, h: 50 + r() * 100 }));
      return <g>{bars.map((b, i) => (<g key={i}><rect x={b.x} y={190 - b.h} width={b.w} height={b.h} fill={i % 3 === 0 ? `url(#${dots})` : `url(#${hatch})`} stroke={INK} strokeWidth="1.2" />
        {Array.from({ length: Math.floor(b.h / 18) }, (_, k) => <rect key={k} x={b.x + 4} y={190 - b.h + 6 + k * 18} width={b.w - 8} height="5" fill={INK} opacity=".55" />)}</g>))}
        <circle cx={240 + r() * 30} cy="40" r="20" fill={`url(#${dots})`} stroke={INK} /></g>;
    }
    case "grid":
      return <g>{Array.from({ length: 5 }, (_, i) => Array.from({ length: 7 }, (_, j) => <rect key={`${i}${j}`} x={14 + j * 40} y={14 + i * 34} width="34" height="28" fill={r() > .55 ? `url(#${dots})` : r() > .5 ? `url(#${hatch})` : "none"} stroke={INK} strokeWidth="1" />))}</g>;
    case "columns":
      return <g><path d="M20 60 L150 20 L280 60 Z" fill={`url(#${hatch})`} stroke={INK} strokeWidth="1.5" />{Array.from({ length: 6 }, (_, i) => <rect key={i} x={36 + i * 42} y="68" width="20" height="104" fill={`url(#${dots})`} stroke={INK} />)}<rect x="16" y="172" width="268" height="14" fill={INK} /></g>;
    case "globe":
      return <g><circle cx="150" cy="100" r="82" fill={`url(#${dots})`} stroke={INK} strokeWidth="1.6" />{[28, 52, 74].map((rx) => <ellipse key={rx} cx="150" cy="100" rx={rx} ry="82" fill="none" stroke={INK} />)}{[-50, -22, 0, 22, 50].map((y) => <ellipse key={y} cx="150" cy={100 + y} rx={Math.sqrt(82 * 82 - y * y)} ry="6" fill="none" stroke={INK} />)}<path d="M40 150 Q150 40 260 150" fill="none" stroke={INK} strokeWidth="2" strokeDasharray="5 4" /></g>;
    case "leaf":
      return <g>{Array.from({ length: 5 }, (_, i) => { const a = -60 + i * 30; return <path key={i} d="M150 190 C110 140 110 70 150 20 C190 70 190 140 150 190 Z" fill={i % 2 ? `url(#${dots})` : `url(#${hatch})`} stroke={INK} transform={`rotate(${a} 150 190) scale(${0.8 + r() * 0.15})`} />; })}<path d="M150 190 L150 40" stroke={INK} strokeWidth="1.5" /></g>;
    case "orbit":
      return <g><circle cx="150" cy="100" r="22" fill={INK} />{[40, 66, 92].map((rr, i) => <g key={rr}><ellipse cx="150" cy="100" rx={rr * 1.6} ry={rr * .7} fill="none" stroke={INK} transform={`rotate(${-18 + i * 18} 150 100)`} /><circle cx={150 + rr * 1.6 * Math.cos(r() * 6)} cy={100} r="6" fill={`url(#${dots})`} stroke={INK} /></g>)}</g>;
    case "waves":
      return <g>{Array.from({ length: 9 }, (_, i) => <path key={i} d={`M0 ${40 + i * 16} ${Array.from({ length: 6 }, (_, k) => `Q${25 + k * 50} ${40 + i * 16 + (k % 2 ? 10 : -10) * (0.6 + r() * .6)} ${50 + k * 50} ${40 + i * 16}`).join(" ")}`} fill="none" stroke={INK} strokeWidth={i % 3 === 0 ? 2 : 1} />)}</g>;
    case "field":
      return <g><rect x="0" y="120" width="300" height="80" fill={`url(#${hatch})`} />{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${i * 26} 200 L${150 + (i - 6) * 8} 120`} stroke={INK} />)}<circle cx="220" cy="48" r="26" fill={`url(#${dots})`} stroke={INK} /></g>;
    case "molecule": {
      const pts = Array.from({ length: 7 }, () => [30 + r() * 240, 24 + r() * 150]);
      return <g>{pts.map((p, i) => i ? <line key={i} x1={pts[i - 1][0]} y1={pts[i - 1][1]} x2={p[0]} y2={p[1]} stroke={INK} strokeWidth="1.5" /> : null)}{pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={10 + r() * 12} fill={i % 2 ? `url(#${dots})` : INK} stroke={INK} />)}</g>;
    }
    case "horizon":
      return <g><circle cx="150" cy="110" r="46" fill={`url(#${dots})`} stroke={INK} /><rect x="0" y="110" width="300" height="90" fill={`url(#${hatch})`} />{Array.from({ length: 6 }, (_, i) => <line key={i} x1={40 + i * 10} x2={260 - i * 10} y1={122 + i * 12} y2={122 + i * 12} stroke={INK} />)}</g>;
    case "circuit":
      return <g>{Array.from({ length: 8 }, (_, i) => { const y = 20 + i * 22; const x = 20 + r() * 120; return <g key={i}><path d={`M0 ${y} H${x} V${y + 11} H${x + 80 + r() * 100}`} fill="none" stroke={INK} strokeWidth="1.4" /><circle cx={x + 40} cy={y + 11} r="4" fill={INK} /></g>; })}<rect x="110" y="70" width="80" height="56" fill={`url(#${dots})`} stroke={INK} strokeWidth="2" /></g>;
    case "chart": {
      const v = Array.from({ length: 7 }, () => 30 + r() * 110);
      return <g><line x1="14" y1="186" x2="290" y2="186" stroke={INK} strokeWidth="1.5" />{v.map((h, i) => <rect key={i} x={24 + i * 38} y={186 - h} width="26" height={h} fill={i % 2 ? `url(#${hatch})` : `url(#${dots})`} stroke={INK} />)}</g>;
    }
    case "mountain":
      return <g><path d="M0 190 L70 70 L110 120 L170 30 L240 130 L300 80 L300 190 Z" fill={`url(#${hatch})`} stroke={INK} strokeWidth="1.5" /><path d="M170 30 L150 70 L170 62 L184 80 Z" fill={`url(#${dots})`} stroke={INK} /><circle cx="46" cy="40" r="16" fill={`url(#${dots})`} stroke={INK} /></g>;
    case "crowd":
      return <g>{Array.from({ length: 28 }, (_, i) => { const x = 14 + (i % 14) * 20 + (Math.floor(i / 14) ? 10 : 0); const y = 110 + Math.floor(i / 14) * 42 + r() * 6; return <g key={i}><circle cx={x} cy={y} r="7" fill={INK} /><path d={`M${x - 9} ${y + 32} Q${x} ${y + 6} ${x + 9} ${y + 32} Z`} fill={i % 3 ? `url(#${dots})` : `url(#${hatch})`} stroke={INK} /></g>; })}</g>;
  }
}

export function PressImage({ seed, motifName, pillar, caption, credit, wide, alt = "" }: { seed: string; motifName?: Motif; pillar?: Pillar; caption?: string; credit?: string; wide?: boolean; alt?: string }) {
  const uid = useId().replace(/:/g, "");
  const dots = `d${uid}`, hatch = `h${uid}`;
  const m = motifName ?? (pillar ? PILLAR_MOTIF[pillar] : "orbit");
  const r = mulberry32(hashString(seed));
  return (
    <figure className={`press${wide ? " press--wide" : ""}`}>
      <div className="press__frame">
        <svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label={alt || caption || "Illustration"}>
          <defs>
            <pattern id={dots} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="3" cy="3" r={1 + r() * 0.8} fill={INK} /></pattern>
            <pattern id={hatch} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform={`rotate(${f(40 + r() * 20)})`}><line x1="0" y1="0" x2="0" y2="5" stroke={INK} strokeWidth="1" /></pattern>
          </defs>
          {motif(m, r, dots, hatch)}
        </svg>
      </div>
      {(caption || credit) && <figcaption>{caption} {credit && <span className="credit">{credit}</span>}</figcaption>}
    </figure>
  );
}

export function StoryImage({ a, wide }: { a: Article; wide?: boolean }) {
  if (a.image) return (
    <figure className={`press${wide ? " press--wide" : ""}`}>
      <div className="press__frame"><img src={a.image.src} srcSet={a.image.srcSet} sizes="(max-width: 900px) 100vw, 60vw" alt={a.image.alt} loading="lazy" referrerPolicy="no-referrer" style={{ width: "100%", height: "100%", objectFit: "cover", filter: "var(--img-filter)" }} /></div>
      <figcaption><span className="credit">{a.image.credit}</span></figcaption>
    </figure>
  );
  return <PressImage seed={a.id} pillar={a.pillar} wide={wide} caption={a.demo ? "Procedural engraving for a fictional demo story." : "Procedural engraving."} credit="IvyHuts press" alt={a.title} />;
}
