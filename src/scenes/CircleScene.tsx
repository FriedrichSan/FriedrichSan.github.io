import { useEffect, useRef, useState } from "react";
import { papers, paperSymbol, type Work } from "@/config";
import { PaperCircle } from "./PaperCircle";
import styles from "./papers.module.css";

const paperFromHash = () => papers.find((p) => location.hash === "#p" + p.id) ?? papers[0];
const wrap = (i: number) => (i + papers.length) % papers.length;

function Abstract({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={styles.toggle} aria-controls="paper-abstract"
        aria-expanded={open} onClick={() => setOpen(!open)}>Abstract</button>
      <p hidden={!open} id="paper-abstract" className={styles.abstract}>
        {text.split(/(\*[^*]+\*|_\{[^}]+\})/g).map((s, i) => {
          if (s.startsWith("*")) return <i key={i}>{s.slice(1, -1)}</i>;
          if (s.startsWith("_{")) return <sub key={i}><i>{s.slice(2, -1)}</i></sub>;
          return s;
        })}
      </p>
    </>
  );
}

function PaperEntry({ paper }: { paper: Work }) {
  const notes = paper.notes ?? [];
  return (
    <div className={styles.entry}>
      <h1 id="paper-title" aria-live="polite" aria-atomic="true">
        <a href={paper.href} target="_blank" rel="noopener">{paper.title}</a>
      </h1>
      {paper.coauthors && <p className={styles.authors}><i>with</i> {paper.coauthors}</p>}
      <div className={styles.links}>
        <a href={paper.href} target="_blank" rel="noopener">{paper.label}</a>
        {paper.abstract && <Abstract text={paper.abstract} />}
      </div>
      {notes.length > 0 && (
        <section className={styles.supplements} aria-labelledby="notes-heading">
          <h2 id="notes-heading">
            {notes.length === 1 ? "Companion note for " : "Companion notes for "}
            <i>{paperSymbol(paper)}</i>
          </h2>
          <ul>
            {notes.map((n) => (
              <li key={n.href}>
                <a href={n.href} title={n.abstract} target="_blank" rel="noopener">
                  <span className={styles.locator}>{n.section}</span>
                  <span className={styles.noteTitle}>{n.title}</span>
                  <span className={styles.tag}>PDF</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Bibliography({ paper, select }: { paper: Work; select: (p: Work) => void }) {
  const index = papers.indexOf(paper);
  const menu = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const active = document.activeElement;
      if (menu.current?.open) {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const options = [...menu.current.querySelectorAll<HTMLButtonElement>("ol button")];
        const i = options.findIndex((b) => b === active);
        const step = event.key === "ArrowUp" ? -1 : 1;
        options[wrap(i < 0 ? index : i + step)].focus();
        return;
      }
      const pin = active?.classList.contains(styles.point);
      let next: number;
      if (event.key === "ArrowLeft" || (pin && event.key === "ArrowUp")) next = index - 1;
      else if (event.key === "ArrowRight" || (pin && event.key === "ArrowDown")) next = index + 1;
      else if (pin && event.key === "Home") next = 0;
      else if (pin && event.key === "End") next = papers.length - 1;
      else return;
      event.preventDefault();
      const p = papers[wrap(next)];
      select(p);
      if (pin) requestAnimationFrame(() => document.getElementById("point-" + p.id)?.focus());
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [index, select]);

  return (
    <div className={styles.browse}>
      <button aria-label="Previous paper" onClick={() => select(papers[wrap(index - 1)])}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" /></svg>
      </button>
      <button aria-haspopup="dialog" onClick={() => {
        menu.current?.showModal();
        menu.current?.querySelector<HTMLButtonElement>('[aria-current="true"]')?.focus();
      }}>Index <span>{index + 1} / {papers.length}</span></button>
      <button aria-label="Next paper" onClick={() => select(papers[wrap(index + 1)])}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" /></svg>
      </button>
      <dialog ref={menu} aria-labelledby="index-title" onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const b = e.currentTarget.getBoundingClientRect();
        if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) {
          e.currentTarget.close();
        }
      }}>
        <div className={styles.dialogHead}>
          <h2 id="index-title">Paper index</h2>
          <form method="dialog"><button aria-label="Close index">×</button></form>
        </div>
        <ol>
          {papers.map((p) => {
            const count = p.notes?.length ?? 0;
            return (
              <li key={p.id}>
                <button aria-current={p === paper} onClick={() => { menu.current?.close(); select(p); }}>
                  <i>{paperSymbol(p)}</i>
                  <span>{p.title}</span>
                  <small>{p.year} · {count} companion {count === 1 ? "note" : "notes"}</small>
                </button>
              </li>
            );
          })}
        </ol>
      </dialog>
    </div>
  );
}

export function CircleScene({ onBack }: { onBack: () => void }) {
  const [paper, setPaper] = useState(paperFromHash);
  const [replay, setReplay] = useState(0);
  const area = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function change() { setPaper(paperFromHash()); }
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);

  function select(p: Work) {
    if (p !== paper) {
      setPaper(p);
      history.replaceState(history.state, "", "#p" + p.id);
    }
  }
  return (
    <div ref={area} className={styles.scene}>
      {paper ? (
        <div className={styles.body}>
          <PaperCircle key={replay} paper={paper} select={select} />
          <article id="paper-details" aria-labelledby="paper-title">
            <div className={styles.byline}>
              <div className={styles.meta}>
                <i>{paperSymbol(paper)}</i><span />{paper.kind} · {paper.year}
              </div>
              {papers.length > 1 && <Bibliography paper={paper} select={select} />}
            </div>
            <PaperEntry key={paper.id} paper={paper} />
          </article>
        </div>
      ) : <p className="m-auto italic">I have no papers yet.</p>}
      <footer>
        <button onClick={onBack}>← back to the resolution</button>
        {paper && <button onClick={() => {
          area.current?.scrollTo(0, 0);
          setReplay(replay + 1);
        }}>
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.45"
            strokeLinecap="round" strokeLinejoin="round"><path d="M2.6 2.8v5.1h5.1M2.8 7.7a7.45 7.45 0 1 1 .6 6" /></svg>
          Replay
        </button>}
        <span>E ≅ ℙ¹</span>
      </footer>
    </div>
  );
}
