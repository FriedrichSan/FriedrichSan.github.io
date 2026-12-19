import React, { useCallback, useEffect, useRef, useState } from "react";
import { papers, paperNotes, type Work } from "@/config";
import {
  useStage,
  easeInOutCubic,
  easeOutCubic,
  clamp01,
  lerp,
  strokePath,
  RED,
} from "@/lib/stage";
import { Card } from "@/components/Card";

// morph the red line segment into the circle  P^1(R) ~= S^1
const SEG_T = 1.7;
const ZOOM_OUT = 0.6;
const MENU_ID = "p1-paper-note-menu";
// grace period so the pointer can travel from the orbiting note to the menu
const HOVER_CLOSE_DELAY = 1000;

interface Props {
  onBack: () => void;
}

export const CircleScene: React.FC<Props> = ({ onBack }) => {
  const [selected, setSelected] = useState<Work | null>(null);
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [ready, setReady] = useState(false);
  const clusterRef = useRef<HTMLDivElement | null>(null);
  const controlRef = useRef<HTMLButtonElement | null>(null);
  const stemRef = useRef<HTMLSpanElement | null>(null);
  const hoverCloseTimer = useRef<number | null>(null);
  const pauseRef = useRef(false);
  const rotRef = useRef(0);
  const lastRef = useRef<number | null>(null);

  const expanded = hovered || focused || pinned;
  const entries = [
    ...papers.map((item, i) => ({
      key: `paper-${i}`,
      prefix: `${i + 1}.`,
      item,
      note: false,
    })),
    ...paperNotes.map((item, i) => ({
      key: `note-${i}`,
      prefix: "note.",
      item,
      note: true,
    })),
  ];

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => {
      if (lastRef.current == null) lastRef.current = t;
      const dt = Math.min(t - lastRef.current, 0.05);
      lastRef.current = t;
      if (
        !pauseRef.current &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
        t > ZOOM_OUT + SEG_T
      ) {
        rotRef.current += dt * 0.055;
      }

      const cx0 = w / 2;
      const cy0 = h / 2;
      const R = Math.min(w, h) * 0.29;
      const half = R; // line half-length

      const grow = easeOutCubic(clamp01(t / ZOOM_OUT));
      const s = easeInOutCubic(clamp01((t - ZOOM_OUT) / SEG_T));

      // --- draw the curve (line -> circle) ---
      const pts: [number, number][] = [];
      const N = 220;
      for (let i = 0; i <= N; i++) {
        const u = -1 + (2 * i) / N;
        const th = Math.PI * u;
        const x0 = 0;
        const y0 = u * half * grow;
        const x1 = R * Math.sin(th);
        const y1 = -R * Math.cos(th);
        const xm = lerp(x0, x1, s);
        const ym = lerp(y0, y1, s);
        pts.push([cx0 + xm, cy0 + ym]);
      }
      strokePath(ctx, pts, RED, 2.8);

      // one floating note-control orbits the circle; it pauses while open
      const el = clusterRef.current;
      if (el) {
        const a = -Math.PI * 0.75 + rotRef.current;
        el.style.left = `${cx0 + (R + 4) * Math.cos(a)}px`;
        el.style.top = `${cy0 + (R + 4) * Math.sin(a)}px`;
        const inward = R * 0.64;
        el.style.setProperty("--p1-in-x", `${-Math.cos(a) * inward}px`);
        el.style.setProperty("--p1-in-y", `${-Math.sin(a) * inward}px`);
        const stem = stemRef.current;
        if (stem) {
          stem.style.width = `${Math.max(18, inward - 24)}px`;
          stem.style.transform = `rotate(${a + Math.PI}rad)`;
        }
      }
    },
    []
  );

  const canvasRef = useStage(draw);

  useEffect(() => {
    const id = window.setTimeout(
      () => setReady(true),
      (ZOOM_OUT + SEG_T) * 1000 + 250
    );
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    pauseRef.current = expanded;
  }, [expanded]);

  useEffect(() => {
    if (!pinned) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!clusterRef.current?.contains(event.target as Node)) {
        setPinned(false);
        setHovered(false);
        setFocused(false);
        controlRef.current?.blur();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [pinned]);

  const cancelHoverClose = () => {
    if (hoverCloseTimer.current !== null) {
      window.clearTimeout(hoverCloseTimer.current);
      hoverCloseTimer.current = null;
    }
  };

  const openOnHover = () => {
    cancelHoverClose();
    setHovered(true);
  };

  const closeOnHoverLeave = () => {
    cancelHoverClose();
    hoverCloseTimer.current = window.setTimeout(() => {
      hoverCloseTimer.current = null;
      setHovered(false);
    }, HOVER_CLOSE_DELAY);
  };

  useEffect(() => {
    return () => {
      if (hoverCloseTimer.current !== null) {
        window.clearTimeout(hoverCloseTimer.current);
      }
    };
  }, []);

  const closeMenu = () => {
    cancelHoverClose();
    setPinned(false);
    setHovered(false);
    setFocused(false);
    controlRef.current?.blur();
  };

  return (
    <div className="relative h-full w-full">
      <canvas ref={canvasRef} className="h-full w-full" />

      <div
        ref={clusterRef}
        className={`p1-cluster ${ready ? "is-ready" : ""}`}
        data-open={expanded}
        onMouseEnter={openOnHover}
        onMouseLeave={closeOnHoverLeave}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setFocused(false);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            closeMenu();
          }
        }}
      >
        <button
          ref={controlRef}
          type="button"
          className="p1-control text-red-800"
          aria-label={expanded ? "Close papers and note" : "Open papers and note"}
          aria-expanded={expanded}
          aria-controls={MENU_ID}
          onClick={() => {
            if (pinned) closeMenu();
            else setPinned(true);
          }}
        >
          <span className="p1-control-glyph" aria-hidden="true">
            ♪
          </span>
        </button>

        <span
          ref={stemRef}
          className="p1-stem"
          aria-hidden="true"
          style={{ backgroundColor: RED }}
        />

        <div
          id={MENU_ID}
          className="p1-menu"
          role="menu"
          onMouseEnter={openOnHover}
          onMouseLeave={closeOnHoverLeave}
        >
          {entries.map(({ key, prefix, item, note }) => (
            <button
              key={key}
              type="button"
              role="menuitem"
              onClick={() => {
                setSelected(item);
                closeMenu();
              }}
              className={`p1-menu-item font-serif italic leading-snug ${
                note
                  ? "text-[12px] text-stone-600"
                  : "text-[13px] text-stone-800"
              } transition-colors hover:text-red-800`}
            >
              <span
                className={`mr-1 not-italic text-red-800/70 ${
                  note ? "" : "font-normal"
                }`}
              >
                {prefix}
              </span>
              {item.title}
            </button>
          ))}
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-8 left-1/2 w-full max-w-2xl -translate-x-1/2 px-4 text-center">
        <div className="font-serif text-base italic text-stone-600">
          E ≅ P¹ — and P¹(ℝ) is a circle
        </div>
        {papers.length === 0 && (
          <div className="mt-2 font-serif text-sm italic text-stone-500">
            I have no papers yet.
          </div>
        )}
        <button
          onClick={onBack}
          className="pointer-events-auto mt-2 font-serif text-sm italic text-stone-400 underline decoration-stone-300 underline-offset-4 hover:text-stone-700"
        >
          ← back to the resolution
        </button>
      </div>

      <Card
        open={!!selected}
        onClose={() => setSelected(null)}
        kicker={selected ? `${selected.venue} · ${selected.year}` : undefined}
        title={selected?.title ?? ""}
      >
        {selected?.coauthors && <p className="mb-2 italic">{selected.coauthors}</p>}
        <p className="mb-4">{selected?.abstract}</p>
        <a
          href={selected?.href}
          className="italic text-stone-800 underline decoration-stone-400 underline-offset-4 hover:decoration-stone-800"
        >
          {selected?.venue === "Companion note" ? "read the note →" : "read the paper →"}
        </a>
      </Card>
    </div>
  );
};
