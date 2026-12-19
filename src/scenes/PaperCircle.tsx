import { useEffect, useRef, useState } from "react";
import { papers, paperSymbol, type Work } from "@/config";
import { clamp01, smooth } from "@/lib/stage";
import styles from "./papers.module.css";

// An id always has the same position, even after reordering the bibliography.
// Eight points leave room for touch targets on a phone.
const slots = [-34, -123, 54, 178, -78, 4, 86, 145];
const sheet = (p: Work) => Math.floor((p.id - 1) / slots.length);
const sheets = [...new Set(papers.map(sheet))];
const angle = (p: Work) =>
  slots[(p.id - 1) % slots.length] + 6 * ((sheet(p) * 0.618033988749895) % 1);

const rad = Math.PI / 180;
const tilt = -64 * rad;
const radius = 211;
function point(u: number, v: number, rotation = tilt) {
  return {
    x: 270 + radius * (u * Math.cos(rotation) - v * Math.sin(rotation)),
    y: 270 + radius * (u * Math.sin(rotation) + v * Math.cos(rotation)),
  };
}
const onCircle = (a: number) => point(Math.cos(a), Math.sin(a));
type Point = ReturnType<typeof point>;
const line = (p: Point, q: Point) => ({ x1: p.x, y1: p.y, x2: q.x, y2: q.y });
const pole = point(-1, 0);
const ticks = Array.from({ length: 11 }, (_, i) => i - 5);
const rays = Array.from({ length: 13 }, (_, i) => i - 6);
const ease = (x: number) => smooth(clamp01(x));

function outline(progress: number) {
  if (progress === 1) return "M59 270a211 211 0 1 0 422 0a211 211 0 1 0 -422 0Z";
  // Start from the exceptional line and bend it so its ends meet at infinity.
  const a = Math.PI * progress;
  const scale = Math.sin(Math.min(a, Math.PI / 2));
  const center = (1 + Math.cos(a)) / 2;
  let d = "";
  for (let i = 0; i <= 240; i++) {
    const u = i / 120 - 1;
    const p = point(Math.cos(u * a) - center, a < 1e-6 ? u : Math.sin(u * a) / scale, tilt * progress);
    d += (i ? "L" : "M") + p.x + " " + p.y;
  }
  return d;
}

function useProjection(target: number) {
  const [frame, setFrame] = useState({ time: 0, direction: target });
  const current = useRef<number | null>(null);
  useEffect(() => {
    const opening = current.current === null;
    const from = current.current ?? target - 73;
    const delta = ((target - from + 540) % 360 + 360) % 360 - 180;
    const start = performance.now();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    function draw(now: number) {
      const time = reduced.matches ? 2 : (now - start) / 1000;
      const k = opening ? ease((time - 1.06) / 0.83) : ease(time / 0.42);
      current.current = k === 1 ? target : from + delta * k;
      setFrame({ time: opening ? time : 2, direction: current.current });
      if (k < 1) raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return frame;
}

export function PaperCircle({ paper, select }: { paper: Work; select: (p: Work) => void }) {
  const { time, direction } = useProjection(angle(paper));
  const page = sheet(paper);
  const v = direction * rad - tilt;
  const end = onCircle(v);
  // Project the selected point from infinity onto the tilted real axis.
  const t = Math.tan(v / 2);
  const cut = point(0, Math.max(-1.29, Math.min(1.29, t)));
  const fade = clamp01((1.29 - Math.abs(t)) * 15);

  return (
    <figure className={styles.figure}>
      <div className={styles.drawing}>
        <svg viewBox="0 0 540 540" aria-hidden="true">
          <g stroke="#746752" strokeWidth=".95" opacity={ease((time - 0.89) / 0.44)}>
            <line {...line(point(0, -1.29), point(0, 1.29))} />
            {ticks.map((n) => {
              const len = n % 4 === 0 ? 0.024 : 0.012;
              return <line key={n} {...line(point(-len, n / 4), point(len, n / 4))} />;
            })}
            {[-1, 0, 1].map((n) => {
              const p = point(0.079, n ? n * 1.101 : -0.05);
              return <text key={n} x={p.x} y={p.y + 4} stroke="none">{n === -1 ? "−1" : n}</text>;
            })}
          </g>
          <g stroke="#65594b" strokeWidth="1.08">
            {rays.map((n, i) =>
              <line key={n} {...line(pole, onCircle(n * Math.PI / 8))}
                opacity={ease((time - 1 - 0.039 * i) / 0.45)}
                strokeOpacity={n === 0 ? 0.65 : 0.54 - Math.abs(n) * 0.042} />
            )}
          </g>
          <path d={outline(ease(time / 1.13))} stroke="var(--accent)" strokeWidth="1.65"
            fill="none" strokeLinecap="round" />
          <g opacity={ease((time - 1.1) / 0.33)}>
            <line {...line(pole, end)} stroke="#4a4033" strokeWidth="1.45" />
            {Math.abs(t) > 1 && <line {...line(end, cut)} stroke="#4a4033"
              strokeWidth="1.1" strokeDasharray="3 3" opacity={fade} />}
            <circle cx={pole.x} cy={pole.y} r="4" fill="currentColor" />
            <text x={pole.x - 17} y={pole.y + 26} style={{ fontSize: 26, fill: "currentColor" }}>∞</text>
            <circle cx={cut.x} cy={cut.y} r="3.5" fill="#2e2923" opacity={fade} />
          </g>
        </svg>
        <div role="group" aria-label="Paper points" style={{ opacity: ease((time - 1.15) / 0.53) }}>
          {papers.filter((p) => sheet(p) === page).map((p) => {
            const a = angle(p) * rad;
            const { x, y } = onCircle(a - tilt);
            return (
              <button key={p.id} id={"point-" + p.id} className={styles.point}
                style={{ left: x / 5.4 + "%", top: y / 5.4 + "%" }}
                title={paperSymbol(p) + " · " + p.title} aria-label={"Paper " + p.id + " — " + p.title}
                aria-controls="paper-details" aria-pressed={p === paper} tabIndex={p === paper ? 0 : -1}
                onClick={() => select(p)}>
                <span style={{ transform: "translate(" + Math.cos(a) * 1.57 + "em," + Math.sin(a) * 1.57 + "em)" }}>
                  {paperSymbol(p)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <figcaption>
        <i>E</i>(ℝ) &nbsp;≅&nbsp; ℙ¹(ℝ) &nbsp;≅&nbsp; S¹
        {sheets.length > 1 && <span>Circle {sheets.indexOf(page) + 1} / {sheets.length}</span>}
      </figcaption>
    </figure>
  );
}
