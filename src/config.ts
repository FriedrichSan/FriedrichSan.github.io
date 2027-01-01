// ============================================================
//  内容配置 —— 把下面的占位内容替换成你自己的信息即可
//  所有场景、动画、排版都会自动跟随这份配置更新
// ============================================================

export const site = {
  name: "YunKai Ji",
  tagline: "a student in higher-dimensional algebraic geometry",
  // 个人介绍（点击奇点处的箭头弹出）
  bio: [
    "My name is YunKai Ji, a student working in higher-dimensional algebraic geometry under the supervision of ZhengYu Hu.",
  ],
  links: [
    { label: "Email", href: "mailto:fsanchez@foxmail.com" },
    { label: "GitHub", href: "https://github.com/FriedrichSan" },
  ],
};

// 论文编号决定圆周上的位置。新增论文请使用新的正整数 id，不必调整旧编号。
// 每篇论文的附注只放在它的 notes 里。极简版的 Papers 也从这里生成。
export interface Work {
  id: number;
  title: string;
  kind: string;
  year: number;
  coauthors?: string;
  href: string;
  pdfHref: string;
  label: string;
  abstract?: string;
  notes?: {
    section?: string;
    title: string;
    href: string;
    abstract?: string;
  }[];
}

export function paperSymbol(p: Work) {
  return "P" + String(p.id).replace(/\d/g, (n) => "₀₁₂₃₄₅₆₇₈₉"[Number(n)]);
}

// 标题直达 PDF，编号打开详情页。两个链接使用同一版本。
function arXiv(id: string) {
  return {
    pdfHref: `https://arxiv.org/pdf/${id}`,
    href: `https://arxiv.org/abs/${id}`,
    label: "arXiv:" + id.replace(/v\d+$/, ""),
  };
}

export const papers: Work[] = [
  {
    id: 2,
    title: "Termination in codimension three for flips of terminal varieties with difficulty zero",
    kind: "Preprint",
    year: 2026,
    ...arXiv("2612.32228"),
    abstract:
      "We prove that every sequence of *K*-flips starting from a projective ℚ-factorial Gorenstein terminal variety of dimension at most 6 terminates. We impose no Gorenstein assumption on the subsequent models. More generally, let *X* be a projective ℚ-factorial terminal variety of arbitrary dimension. Suppose that Shokurov’s difficulty *d*(*X*) vanishes. Then in any sequence of *K*-flips starting from *X*, only finitely many steps have a flipping or flipped locus with an irreducible component of codimension 2 or 3.",
  },
  {
    id: 1,
    title: "Log abundance via pluricanonical nonvanishing",
    kind: "Preprint",
    year: 2026,
    coauthors: "Zhengyu Hu and Kefeng Liu",
    ...arXiv("2612.25116v1"),
    abstract:
      "We give a short proof of the good minimal model theorem over ℂ, combining OpenAI’s nonvanishing argument with the Cao–Păun extension theorem for dlt pairs. A log canonical pair (*X*, *B*) with an ℝ-boundary, projective over a quasi-projective variety *Z*, has a good minimal model over *Z* if *K*_{X} + *B* is pseudo-effective over *Z*. For smooth projective *X* with *K*_{X} pseudo-effective, we deduce pluricanonical nonvanishing from the existence of good minimal models in lower dimensions. If κ(*X*) = −∞, ordinary jets on a projective bundle over *X* × *X* give divisors on *X* whose multiplicities exceed a volume bound.",
    notes: [
      {
        section: "§ 5",
        title: "Volume bound for vanishing orders",
        abstract:
          "Jets, the Seshadri constant and moving base components. Notes on Section 5 of Log abundance via pluricanonical nonvanishing.",
        href: "/notes/volume-bound-for-vanishing-orders.pdf?v=bd35617ba29d",
      },
    ],
  },
];

// Talk 与 Note —— 按主题排布在 strict transform 展开的 curve family 上。
// 每个 note 用 category 指定它属于哪个方向，没写的会归到 "Other"。
export interface Talk {
  id?: string;
  title: string;
  event: string;
  date: string;
  kind: "talk" | "note";
  category?: string;
  abstract: string;
  href?: string;
}

// 方向 —— 每个方向在曲线族里占一条曲线。
// parameter ∈ [-1, 1]：负数画在左边、正数画在右边；曲线只有 7 条
// （-1, -0.65, -0.32, 0, 0.32, 0.65, 1），所以最多 6 个方向（0 留给过场那条曲线）。
// number 用来排列方向，markerQ 可指定标记在该曲线上的位置（0 到 1）。
export const noteGroups = [
  {
    id: "birational",
    number: 1,
    title: "Birational geometry",
    subtitle: "birational maps & the minimal model program",
    symbol: "B",
    parameter: -1,
  },
  {
    id: "modern-mmp",
    number: 3,
    title: "Modern Minimal Model Program",
    subtitle: "flips, termination & abundance",
    symbol: "M",
    parameter: -0.5,
    markerQ: 0.10,
  },
  {
    id: "vmrt",
    number: 2,
    title: "Odds and ends",
    subtitle: "assorted topics",
    symbol: "O",
    parameter: 1,
  },
  {
    id: "interesting-examples",
    number: 4,
    title: "Interesting examples",
    subtitle: "quadratic twists & Wehler varieties",
    symbol: "E",
    parameter: 0.65,
    markerQ: 0.41,
  },
  {
    id: "revised-textbooks",
    number: 5,
    title: "Revised Textbooks",
    subtitle: "revisions & annotations",
    symbol: "R",
    parameter: 0.32,
    markerQ: 0.91,
  },
] as const;

export const talks: Talk[] = [
  {
    id: "nakayama-zariski-decomposition",
    title: "Noboru Nakayama — Zariski-decomposition and Abundance",
    event: "Working transcription",
    date: "2004",
    kind: "note",
    category: "revised-textbooks",
    abstract: "Working transcription of the 2004 text, with editorial notes after the index.",
    href: "/notes/nakayama.pdf?v=41c34cec1f9e",
  },
  {
    id: "birational-geometry-seminar",
    title: "Birational Geometry Seminar",
    event: "Personal notes",
    date: "2026",
    kind: "note",
    category: "birational",
    abstract: "A seminar lecture note in Birational Geometry, especially the Minimal Model Program",
    href: "/notes/birational-geometry.pdf",
  },
  {
    id: "birational-geometry-revised",
    title: "Birational Geometry revised",
    event: "Personal notes",
    date: "2026",
    kind: "note",
    category: "birational",
    abstract: "Revised by GPT6 Astra Model and me, now covering Chapters 1–6 and Appendices A–D. Be careful: the revised version is very terse.",
    href: "/notes/bgr.pdf",
  },
  {
    id: "complex-contact-structures",
    title: "Complex Contact Structures",
    event: "Reading notes",
    date: "2026",
    kind: "note",
    category: "vmrt",
    abstract: "Proofs and calculations following the annotated Fano contact reading notes.",
    href: "/notes/complex-contact-structures.pdf",
  },
  {
    id: "hilbert-schemes",
    title: "Hilbert Schemes",
    event: "VMRT seminar",
    date: "2026",
    kind: "note",
    category: "vmrt",
    abstract: "Seminar note on Hilbert schemes.",
    href: "/notes/hilbert-schemes.pdf",
  },
  {
    id: "incidence-schemes",
    title: "Incidence Schemes",
    event: "VMRT seminar",
    date: "2026",
    kind: "note",
    category: "vmrt",
    abstract: "Seminar note on incidence schemes.",
    href: "/notes/incidence-schemes.pdf",
  },
  {
    id: "stable-maps",
    title: "Stable Maps: Basic Definitions",
    event: "VMRT seminar",
    date: "2026",
    kind: "note",
    category: "vmrt",
    abstract: "Basic definitions for stable maps.",
    href: "/notes/stable-maps-basic-definitions.pdf",
  },
  {
    id: "quadratic-twists-and-derived-torelli",
    title: "Quadratic twists and the derived Torelli problem for Calabi–Yau threefolds",
    event: "Personal notes",
    date: "2026",
    kind: "note",
    category: "interesting-examples",
    abstract: "Two simply connected Calabi–Yau threefolds in the same smooth projective family that are neither derived equivalent nor birational.",
    href: "/notes/quadratic-twists-and-derived-torelli.pdf?v=f03b3ecf9c83",
  },
  {
    id: "uniform-bounds",
    title: "Uniform bounds for the length of the MMP on blow-ups of ℙ¹-bundles over Wehler varieties",
    event: "Personal notes",
    date: "2026",
    kind: "note",
    category: "interesting-examples",
    abstract: "Explicit bounds on the length of the MMP for klt pairs on certain blow-ups of split ℙ¹-bundles over Wehler varieties and their projective ℚ-factorial small modifications.",
    href: "/notes/uniform-bounds.pdf",
  },
  {
    id: "canonical-bundle-formula",
    title: "Canonical Bundle Formula",
    event: "Personal notes",
    date: "2026",
    kind: "note",
    category: "modern-mmp",
    abstract: "Notes on the canonical bundle formula for generalized pairs, discriminant and moduli b-divisors, abundance and restriction to lc strata.",
    href: "/notes/canonical-bundle-formula.pdf",
  },
  {
    id: "hu-rational-polytope-decomposition-method",
    title: "Hu's rational polytope decomposition method",
    event: "Personal notes",
    date: "2026",
    kind: "note",
    category: "modern-mmp",
    abstract: "A detailed account of Hu's rational polytope argument for lc-trivial fibrations and its applications to abundance.",
    href: "/notes/hu-rational-polytope-decomposition-method.pdf?v=c2c7a9cd8ab3",
  },
  {
    id: "adjunction-phenomenon-generalized-pairs",
    title: "Adjunction Phenomenon on Generalized Pairs",
    event: "Personal notes",
    date: "2026",
    kind: "note",
    category: "modern-mmp",
    abstract: "Notes on divisorial adjunction for generalized pairs: generalized dlt singularities, lc centres, and adjunction on lc strata, including abundance on strata.",
    href: "/notes/adjunction-phenomenon-generalized-pairs.pdf",
  },
  {
    id: "nef-abundant-not-log-abundant",
    title: "An example of a nef abundant divisor that is not log-abundant",
    event: "Personal notes",
    date: "2026",
    kind: "note",
    category: "modern-mmp",
    abstract: "An explicit projective-bundle example on an elliptic ruled surface of a nef abundant divisor that is not log-abundant: it is b-abundant but not b-log-abundant, and b-log-abundant but not b-semiample.",
    href: "/notes/nef-abundant-not-log-abundant.pdf",
  },
  {
    id: "b-divisors-abundance-generalized-pairs",
    title: "b-Divisors and Abundance for Generalized Pairs",
    event: "Personal notes",
    date: "2026",
    kind: "note",
    category: "modern-mmp",
    abstract: "Notes on b-divisors, generalized pairs, abundance, Iitaka and numerical dimensions, and log canonical centers.",
    href: "/notes/b-divisors-and-abundance-for-generalized-pairs.pdf",
  },
];
