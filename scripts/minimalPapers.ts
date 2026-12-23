import { readFileSync, writeFileSync } from "node:fs";
import { papers } from "../src/config";

function escapeHtml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

// Keep minimal.html a complete static page even with JavaScript disabled.
export function syncMinimalPapers(file: string) {
  const html = readFileSync(file, "utf8");
  const start = "    <!-- Papers from src/config.ts -->";
  const end = "    <!-- End papers -->";
  const begin = html.indexOf(start);
  const finish = html.indexOf(end);
  if (begin < 0 || finish <= begin) throw Error("Missing Papers markers in minimal.html");

  const seen = new Set<number>();
  const lines = [start, '    <h2 id="papers">Papers</h2>', "    <ul>"];
  for (const p of papers) {
    if (!Number.isSafeInteger(p.id) || p.id < 1 || seen.has(p.id)) {
      throw Error("Expected a unique positive paper id for " + p.title);
    }
    seen.add(p.id);
    const authors = p.coauthors ? " (with " + escapeHtml(p.coauthors) + ")" : "";
    lines.push(
      '      <li id="p' + p.id + '">',
      '        <a href="' + escapeHtml(p.pdfHref) + '">' + escapeHtml(p.title) + '</a>' + authors + ",",
      '        <a href="' + escapeHtml(p.href) + '">' + escapeHtml(p.label) + '</a>, ' + p.year + ".",
    );
    if (p.notes?.length) {
      lines.push("        <ul>");
      for (const n of p.notes) {
        const section = n.section ? " for " + escapeHtml(n.section) : "";
        lines.push('          <li>Companion note' + section + ' — <a href="' +
          escapeHtml(n.href) + '">' + escapeHtml(n.title) + ' (PDF)</a></li>');
      }
      lines.push("        </ul>");
    }
    lines.push("      </li>");
  }
  lines.push("    </ul>");
  const next = html.slice(0, begin) + lines.join("\n") + "\n" + html.slice(finish);
  if (next !== html) writeFileSync(file, next);
  return next;
}
