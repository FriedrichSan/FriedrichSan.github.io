import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { noteGroups, talks } from "@/config";
import { Card } from "@/components/Card";
import { clamp01, lerp, INK, RED, useStage } from "@/lib/stage";
import { sampleFamilySlerp, slerpProgress, slerpSpread, SLERP_DURATION } from "@/lib/curveFamilySlerp";
import "./family.css";

type Pt = [number, number];

/* The seven members at rest. Each notes section marks one member. */
const PARAMETERS = [-1, -0.65, -0.32, 0, 0.32, 0.65, 1];
const SAMPLES = 320;
const MORPH = 1.40;     // the strict transform turns into the family's pose
const REVEAL = 3.85;     // the notes appear once the family has settled
const CAM_THETA = 2.7;
const CAM_PHI = 1.35;

/* The family is drawn after Hartshorne, Algebraic Geometry (1977), III Fig. 11;
   the attribution lives here rather than on the page.
   The curve seen from camera angle `camera` ∈ [0,1]: 0 is the chart of the
   blow-up scene (face on), 1 is the settled pose of the family. `spread`
   pushes a member out of the centre curve in depth. */
function posedPoint(q: number, a: number, spread: number, camera: number, idle: number): Pt {
  const u = -1.42 + 2.84 * q;
  const x = 0.72 * (u * u - 1);
  const y = u;
  const z = 0.78 * (u * u * u - u) + 0.38 * (a * spread) * (u * u - 1);
  const theta = CAM_THETA * camera + idle;
  const phi = CAM_PHI * (1 - (1 - camera) ** 5) + idle * 0.4;
  const rx = x * Math.cos(theta) + z * Math.sin(theta);
  const rz = -x * Math.sin(theta) + z * Math.cos(theta);
  const ry = y * Math.cos(phi) - rz * Math.sin(phi);
  const depth = y * Math.sin(phi) + rz * Math.cos(phi);
  const roll = -0.08 * camera;
  const px = rx * Math.cos(roll) - ry * Math.sin(roll);
  const py = rx * Math.sin(roll) + ry * Math.cos(roll);
  const perspective = 1 / (1 + 0.045 * camera * depth);
  const zoom = 1 / (1 + 0.42 * Math.sin(theta) ** 2);
  return [px * 1.35 * perspective * zoom, py * perspective * zoom];
}

const familyPoint = (q: number, a: number, spread: number, idle: number): Pt =>
  posedPoint(q, a, spread, 1, idle);

/* the small traveller dot: blue, so it never competes with the red marks */
const BLUE = "#2b5fa8";

const smooth = (t: number) => {
  const p = clamp01(t);
  return p * p * (3 - 2 * p);
};

/* ?at= freezes the clock in development, for deterministic screenshots */
const FROZEN = (() => {
  if (!import.meta.env.DEV) return null;
  const raw = new URLSearchParams(location.search).get("at");
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? Math.min(12, value) : null;
})();

function entryCount(group: { id: string; notes: readonly unknown[] }) {
  const count = group.notes.length;
  const unit = group.id === "revised-textbooks" ? "textbook" : "note";
  return String(count).padStart(2, "0") + " " + unit + (count === 1 ? "" : "s");
}

export function FamilyScene({ onBack }: { onBack: () => void }) {
  const groups = useMemo(() => {
    const list = noteGroups.map(group => ({
      ...group,
      /* the card sits on the nearest member of the family, whatever the config asks for */
      parameter: PARAMETERS.reduce((best, p) => (Math.abs(p - group.parameter) < Math.abs(best - group.parameter) ? p : best), PARAMETERS[0]),
      notes: talks.filter(n => n.category === group.id),
    }));
    /* spread the markers along each side, so two neighbouring directions do not
       stack their dots and initials on top of each other */
    const left = list.filter(g => g.parameter < 0).sort((a, b) => a.parameter - b.parameter);
    const right = list.filter(g => g.parameter > 0).sort((a, b) => b.parameter - a.parameter);
    return list.map(group => ({
      ...group,
      q: "markerQ" in group ? group.markerQ : group.parameter < 0
        ? 0.06 + left.findIndex(g => g.id === group.id) * 0.08
        : group.parameter > 0
          ? 0.94 - right.findIndex(g => g.id === group.id) * 0.08
          : 0.5,
    })).sort((a, b) => a.number - b.number);
  }, []);
  const [panel, setPanel] = useState<(typeof groups)[number] | null>(() => {
    if (!import.meta.env.DEV) return null;
    const id = new URLSearchParams(location.search).get("panel");
    return groups.find(g => g.id === id && g.notes.length) ?? null;
  });
  /* two entrances, picked at random each time the scene is opened */
  const [variant] = useState<"turn" | "slerp">(() => {
    if (import.meta.env.DEV) {
      const forced = new URLSearchParams(location.search).get("variant");
      if (forced === "turn" || forced === "slerp") return forced;
    }
    return Math.random() < 0.5 ? "turn" : "slerp";
  });
  const [hovered, setHovered] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [ready, setReady] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const phaseRef = useRef<HTMLSpanElement>(null);
  const clock = useRef({ age: 0, last: 0, ready: false });
  const paths = useRef(new Map<string, Pt[]>());
  const markers = useRef(new Map<string, Pt>());

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const forced = new URLSearchParams(location.search).get("motion") === "reduce";
    const update = () => setReduced(mq.matches || forced);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const draw = useCallback((ctx: CanvasRenderingContext2D, w: number, h: number, time: number) => {
    const root = rootRef.current;
    if (!root) return;
    const s = { hovered, paused, reduced, selected: !!panel };
    const dt = clock.current.last ? Math.min(0.06, time - clock.current.last) : 0;
    clock.current.last = time;
    if (!s.paused && !s.selected && FROZEN === null) clock.current.age += dt;
    const age = s.reduced ? 12 : (FROZEN ?? clock.current.age);

    const compact = w < 900;
    const landscape = window.innerWidth <= 1100 && window.innerHeight <= 520 && window.innerWidth > window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const gpt = variant === "slerp";
    const revealAt = gpt ? SLERP_DURATION : REVEAL;
    const spreadAll = smooth(clamp01((age - 1.30) / 2.40));
    const idle = s.reduced ? 0 : Math.sin(Math.max(0, age - 3.9) * 0.34) * 0.016;
    const notesIn = smooth(clamp01((age - revealAt) / 0.90));
    root.style.setProperty("--head", String(smooth(clamp01((age - 0.55) / 1.65))));

    const stroke = (pts: Pt[], color: string, width: number, alpha: number) => {
      if (pts.length < 2 || alpha <= 0) return;
      ctx.beginPath();
      ctx.moveTo(...pts[0]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.globalAlpha = alpha;
      ctx.stroke();
      ctx.globalAlpha = 1;
    };

    paths.current.clear();
    markers.current.clear();

    /* the seam: at progress 0 both entrances reproduce the blow-up's last frame.
       On phones the canvas is a smaller box inside the page, so the blow-up's
       viewport coordinates are shifted by the canvas offset. */
    const vw = window.innerWidth, vh = window.innerHeight;
    const box = ctx.canvas.getBoundingClientRect();
    const s0 = Math.min(vw / 5.0, vh / 5.2);
    /* The settled family extends about 1.9 units left and 1.1 right.
       On desktop move the left rail out first, then scale the drawing. */
    const columnWidth = cardRefs.current[0]?.offsetWidth ?? 0;
    const desktopScale = (h - 230) * 0.29;
    const clearance = w * 0.58 - columnWidth - 24;
    const leftRail = Math.max(w * 0.045, Math.min(w * 0.11, clearance - 1.92 * desktopScale));
    const sf = compact
      ? Math.min(w * 0.31, h * (landscape ? 0.30 : 0.27))
      : Math.min(desktopScale, (clearance - leftRail) / 1.92);
    const famCx = compact ? w * 0.50 + sf * 0.39 : w * 0.58;
    const famCy = compact ? h * 0.52 : h * 0.51;
    const settledProject = ([X, Y]: Pt): Pt => [famCx + X * sf, famCy - Y * sf];
    const onCurve = (q: number, parameter: number) => settledProject(
      gpt ? sampleFamilySlerp(q, parameter, age, s.reduced).point : familyPoint(q, parameter, 1, idle)
    );

    /* marked members last, so they sit on top */
    const members = [...PARAMETERS].sort((a, b) => Number(Math.abs(a) === 1) - Number(Math.abs(b) === 1));

    if (gpt) {
      /* the slerp entrance: one continuous movement, the spread starts late */
      const e = slerpProgress(age);
      const S = lerp(s0, sf, e);
      const CXg = lerp(vw * 0.5 - 0.85 * s0 - box.left, famCx, e);
      const CYg = lerp(vh * 0.5 - box.top, famCy, e);
      const project = ([X, Y]: Pt): Pt => [CXg + X * S, CYg - Y * S];
      const copies = slerpSpread(age);
      const t = age;
      for (const a of members) {
        const group = groups.find(g => Math.abs(g.parameter - a) < 1e-6);
        const opacity = a === 0 ? 1 : copies;
        if (opacity <= 0.002) continue;
        const pts: Pt[] = [];
        for (let i = 0; i <= SAMPLES; i++) pts.push(project(sampleFamilySlerp(i / SAMPLES, a, t, s.reduced).point));
        const active = group && s.hovered === group.id;
        const width = group ? 1.9 : a === 0 ? lerp(2.2, 1.05, e) : 0.8;
        const alpha = s.hovered
          ? (active ? 0.98 : 0.2)
          : group ? 0.86 : a === 0 ? lerp(1, 0.38, e) : 0.3 + 0.08 * (1 - Math.abs(a));
        stroke(pts, active ? RED : INK, width + (active ? 0.45 : 0), opacity * alpha);
        if (group && notesIn > 0.65) paths.current.set(group.id, pts);
      }
    } else {
      /* the turning entrance: the camera turns, then the members separate */
      const camera = smooth(clamp01(age / MORPH));
      const CX = lerp(vw * 0.5 - 0.0275 * s0 - box.left, famCx, camera);
      const CY = lerp(vh * 0.5 - box.top, famCy, camera);
      const SX = lerp(1.875 * s0, sf, camera);
      const SY = lerp(s0, sf, camera);
      const frame = ([X, Y]: Pt): Pt => [CX + X * SX, CY - Y * SY];

      /* the strict transform itself; once the family opens it settles to the
         same quiet grey as every unmarked member */
      const centreGroup = groups.find(g => Math.abs(g.parameter) < 1e-6);
      const fade = smooth(clamp01((age - MORPH) / 1.2));
      const centreAlpha = centreGroup ? 1 : lerp(1, 0.38, fade);
      const centreWidth = centreGroup ? 1.9 : lerp(2.2, 1.05, fade);
      {
        const qa = 0.083 * (1 - camera);
        const pts: Pt[] = [];
        for (let i = 0; i <= SAMPLES; i++) pts.push(frame(posedPoint(qa + (1 - 2 * qa) * (i / SAMPLES), 0, 0, camera, idle)));
        stroke(pts, INK, centreWidth, centreAlpha);
      }

      for (const a of members) {
        if (a === 0) continue;
        const group = groups.find(g => Math.abs(g.parameter - a) < 1e-6);
        /* outer members leave the centre curve a beat later: one gesture, not a fan */
        const k = smooth(clamp01((spreadAll - 0.16 * Math.abs(a)) / 0.84));
        if (k <= 0.02) continue;
        const alphaIn = clamp01(k / 0.35);
        const pts: Pt[] = [];
        for (let i = 0; i <= SAMPLES; i++) pts.push(frame(familyPoint(i / SAMPLES, a, k, idle)));
        const active = group && s.hovered === group.id;
        const width = group ? 1.9 : 0.8;
        const alpha = s.hovered
          ? (active ? 0.98 : 0.2)
          : group ? 0.86 : 0.3 + 0.08 * (1 - Math.abs(a));
        stroke(pts, active ? RED : INK, width + (active ? 0.45 : 0), alphaIn * alpha);
        if (group && notesIn > 0.65) paths.current.set(group.id, pts);
      }
    }

    /* the marked points, their names, their leaders */
    type Anchor = { id: string; parameter: number; mx: number; my: number; sy: number; card: HTMLElement; cw: number; ch: number; cardIn: number };
    const anchors: Anchor[] = [];

    groups.forEach((group, index) => {
      const card = cardRefs.current[index];
      if (!card) return;
      const q = group.q;
      const [mx, my] = onCurve(q, group.parameter);
      const [, sy] = settledProject(familyPoint(q, group.parameter, 1, 0));
      const cardIn = smooth(clamp01((age - revealAt - index * 0.1) / 0.9));
      if (notesIn > 0.65) markers.current.set(group.id, [mx, my]);

      ctx.globalAlpha = notesIn;
      ctx.beginPath();
      ctx.arc(mx, my, s.hovered === group.id ? 5 : 3.7, 0, Math.PI * 2);
      ctx.fillStyle = RED;
      ctx.fill();
      ctx.font = `italic ${compact ? 13 : 14}px Georgia, serif`;
      ctx.fillStyle = "#6c4a41";
      if (group.parameter === -1) ctx.fillText(group.symbol, mx + 5, my + 14);
      else if (group.parameter < 0) ctx.fillText(group.symbol, mx - 13, my - 10 - sf * 0.09);
      else if (sy > famCy) ctx.fillText(group.symbol, mx + 13, my + 2);
      else ctx.fillText(group.symbol, mx + 9, my - 7);
      ctx.globalAlpha = 1;

      /* a small traveller drifting along the marked curve */
      if (notesIn >= 1) {
        const t = ((age * 0.035 + index * 0.43) % 0.9) + 0.04;
        const [dx, dy] = onCurve(t, group.parameter);
        ctx.beginPath();
        ctx.arc(dx, dy, 5.4, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(43,95,168,0.16)";
        ctx.globalAlpha = s.hovered === group.id ? 0.3 : 1;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(dx, dy, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = BLUE;
        ctx.globalAlpha = s.hovered === group.id ? 0.25 : 0.95;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      anchors.push({ id: group.id, parameter: group.parameter, mx, my, sy, card, cw: card.offsetWidth, ch: card.offsetHeight, cardIn });
    });

    if (compact) {
      for (const a of anchors) {
        a.card.style.opacity = String(a.cardIn);
        a.card.style.pointerEvents = a.cardIn > 0.7 ? "auto" : "none";
      }
    } else {
      /* negative parameters read on the left, positive on the right; cards stack
         without overlapping, so a third or fourth direction has a place to sit */
      const columns: [Anchor[], "left" | "right"][] = [
        [anchors.filter(a => a.parameter <= 0).sort((a, b) => a.sy - b.sy), "left"],
        [anchors.filter(a => a.parameter > 0).sort((a, b) => a.sy - b.sy), "right"],
      ];
      for (const [list, side] of columns) {
        const gap = Math.max(14, 0.22 * sf);
        let floor = side === "left" ? Math.min(230, h * 0.34) : 92;
        for (const a of list) {
          /* The loop reaches 1.1 units right. Keep the upper leaders above it. */
          const left = side === "left"
            ? leftRail
            : Math.min(w - a.cw - 32, famCx + 1.12 * sf + 32);
          const wanted = side === "left" ? a.sy - a.ch - 22 - sf * 0.18
            : a.sy < famCy ? Math.min(a.sy - 24, famCy - 0.16 * sf - a.ch - gap - 34)
            : famCy + 0.55 * sf;
          const top = Math.min(Math.max(wanted, floor), h - a.ch - 26);
          a.card.style.left = `${left}px`;
          a.card.style.top = `${top}px`;
          a.card.style.opacity = String(a.cardIn);
          a.card.style.pointerEvents = a.cardIn > 0.7 ? "auto" : "none";
          floor = top + a.ch + gap;

          if (notesIn > 0) {
            const edge: Pt = side === "left"
              ? [left + a.cw + 13, top + (a.parameter === -1 ? 22 : a.ch - 14)]
              : [left - 13, top + 22];
            const on = s.hovered === a.id;
            stroke([[a.mx, a.my], edge], on ? RED : "#8a8275", 0.8, a.cardIn * (on ? 0.8 : 0.5));
          }
        }
      }
    }

    if (phaseRef.current) {
      const text = age < 2.4 ? "a family opens in space" : "different directions, a common thread";
      if (phaseRef.current.textContent !== text) phaseRef.current.textContent = text;
    }
    root.dataset.animationTime = age.toFixed(2);
    if (notesIn >= 0.7 && !clock.current.ready) { clock.current.ready = true; setReady(true); }
  }, [groups, variant, hovered, paused, reduced, panel]);

  const canvasRef = useStage(draw);

  const pick = (event: React.PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    let best: string | null = null, bestD = 24;
    /* A tap near a dot belongs to that topic, even where the curves converge. */
    for (const [id, [mx, my]] of markers.current) {
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) { bestD = d; best = id; }
    }
    if (bestD < 15) return best;
    for (const [id, pts] of paths.current) {
      let d = Infinity;
      for (const p of pts) d = Math.min(d, Math.hypot(p[0] - x, p[1] - y));
      if (d < bestD) { bestD = d; best = id; }
    }
    return best;
  };

  const replay = () => {
    clock.current = { age: 0, last: 0, ready: false };
    setReady(false); setPaused(false); setHovered(null);
    setPanel(null);
  };

  return (
    <div className="family-scroll">
      <div className="family-scene" ref={rootRef} data-ready={ready} data-paused={paused} data-reduced-motion={reduced}>
        <div className="family-heading">
          <p className="family-eyebrow">talks &amp; notes</p>
          <h1>A family of notes</h1>
          <p className="family-intro">Select a marked curve. Follow a direction.</p>
        </div>

        {import.meta.env.DEV && (
        <div className="family-controls">
          <button type="button" onClick={replay} aria-label="Replay the transformation">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 7a6 6 0 1 1-.2 5M4 3v4h4" /></svg>replay
          </button>
          <span aria-hidden="true">/</span>
          <button type="button" onClick={() => setPaused(v => !v)} aria-pressed={paused} disabled={reduced}>{paused ? "resume" : "pause"}</button>
        </div>
        )}

        <div className="family-art">
          <canvas
            ref={canvasRef}
            className="family-canvas"
            aria-label="An animated family of curves with one marked member for each direction of notes."
            onPointerMove={event => { if (event.pointerType === "mouse") setHovered(pick(event)); }}
            onPointerLeave={() => setHovered(null)}
            onClick={event => {
              const id = pick(event);
              const group = groups.find(g => g.id === id);
              if (group?.notes.length) setPanel(group);
            }}
            style={{ cursor: groups.some(g => g.id === hovered && g.notes.length) ? "pointer" : "default" }}
          />
        </div>

        <div className="family-cards">
          {groups.map((group, index) => (
          <section
            key={group.id}
            ref={el => { cardRefs.current[index] = el; }}
            className={`family-card family-card-${group.id}`}
            data-side={group.parameter > 0 ? "right" : "left"}
            data-active={hovered === group.id}
            onPointerEnter={() => setHovered(group.id)}
            onPointerLeave={() => setHovered(null)}
          >
            <div className="family-card-topline">
              <span className="family-card-symbol">{group.symbol}<sub>α</sub></span>
              <span>{entryCount(group)}</span>
            </div>
            <h2>{group.title}</h2>
            <p className="family-card-subtitle">{group.subtitle}</p>
            <div className="family-card-rule" />
            <div className="family-card-actions">
              {group.notes.length > 0 ? (
                <button type="button" onClick={() => setPanel(group)} disabled={!ready}>
                  {group.id === "revised-textbooks" ? "Browse textbooks" : "Open the notes"} <span aria-hidden="true">→</span>
                </button>
              ) : (
                <span className="family-card-pending">notes forthcoming</span>
              )}
            </div>
          </section>
          ))}
        </div>

        <footer className="family-footer">
          <span className="family-phase" ref={phaseRef}>a family opens in space</span>
          <p>
            <span className="family-formula">{"{ C"}<sub>α</sub>{" }"}</span>
            <sub>α ∈ Δ</sub> — a family of notes
          </p>
          <button type="button" onClick={onBack}>← back to the resolution</button>
        </footer>

        <Card
          open={!!panel}
          onClose={() => setPanel(null)}
          title={panel?.title ?? ""}
          kicker={panel ? entryCount(panel) + " · " + (panel.id === "revised-textbooks" ? panel.subtitle : "personal notes") : undefined}
        >
          {panel && panel.notes.length > 1 && (
            <ul className="family-note-list">
              {panel.notes.map(note => (
                <li key={note.id ?? note.title} className="family-note-row">
                  <span className="family-note-row-title">{note.title}</span>
                  {note.href
                    ? <a href={note.href} target="_blank" rel="noreferrer">read ↗</a>
                    : <span className="family-note-row-pending">pending</span>}
                </li>
              ))}
            </ul>
          )}
          {panel && panel.notes.length === 1 && (
            <>
              <p className="family-note-single-title">{panel.notes[0].title}</p>
              <p className="mb-5">{panel.notes[0].abstract}</p>
              {panel.notes[0].href
                ? <a href={panel.notes[0].href} target="_blank" rel="noreferrer" className="family-card-link">
                    {panel.id === "revised-textbooks" ? "Open PDF" : "Read the notes"} <span aria-hidden="true">↗</span>
                  </a>
                : <p className="family-pdf-pending">This PDF has not been uploaded yet.</p>}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
