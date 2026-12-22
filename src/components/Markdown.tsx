import Link from "next/link";
import type { ReactNode } from "react";

// Models sometimes write maths-style symbols ($\rightarrow$, \times …). Show the real character instead.
const LATEX: Record<string, string> = {
  rightarrow: "→", Rightarrow: "⇒", to: "→", leftarrow: "←", Leftarrow: "⇐", leftrightarrow: "↔", times: "×", approx: "≈",
  geq: "≥", ge: "≥", leq: "≤", le: "≤", neq: "≠", ne: "≠", checkmark: "✓", cdot: "·", pm: "±", div: "÷", rarr: "→",
};
function cleanLatex(text: string) {
  return text
    .replace(/\$\s*\\([a-zA-Z]+)\s*\$/g, (m, w: string) => LATEX[w] ?? m)
    .replace(/\\(rightarrow|Rightarrow|leftarrow|Leftarrow|leftrightarrow|times|approx|geq|leq|neq|checkmark|cdot)\b/g, (_, w: string) => LATEX[w]);
}

/** Tiny, safe markdown renderer (headings, lists, quotes, bold/italic/code, links). No raw HTML is ever injected. */
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  // Links first so a link inside bold still works; bold/italic content is rendered recursively.
  const re = /(\[[^\]]+\]\((?:\/|https?:\/\/)[^)\s]*\)|\*\*.+?\*\*|\*[^*\s][^*]*\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const k = `${key}-${i++}`;
    if (tok.startsWith("**")) out.push(<strong key={k}>{inline(tok.slice(2, -2), k)}</strong>);
    else if (tok.startsWith("`")) out.push(<code key={k}>{tok.slice(1, -1)}</code>);
    else if (tok.startsWith("[")) {
      const mm = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/)!;
      // Drop a URL the model repeated inside the label: "Practice TFNG (/practice?...)" -> "Practice TFNG"
      const label = mm[1].replace(/\s*\((?:\/|https?:\/\/)[^)]*\)\s*$/, "").trim() || mm[1];
      const href = mm[2];
      out.push(
        href.startsWith("/") ? (
          <Link key={k} href={href}>
            {label}
          </Link>
        ) : (
          <a key={k} href={href} target="_blank" rel="noreferrer noopener">
            {label}
          </a>
        ),
      );
    } else out.push(<em key={k}>{inline(tok.slice(1, -1), k)}</em>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text }: { text: string }) {
  const lines = cleanLatex(text.replace(/\r/g, "")).split("\n");
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];
  let quote: string[] = [];
  let n = 0;
  const flushQuote = () => {
    if (quote.length) {
      blocks.push(<blockquote key={`q${n++}`}>{inline(quote.join(" "), `q${n}`)}</blockquote>);
      quote = [];
    }
  };
  const flushPara = () => {
    if (para.length) {
      blocks.push(<p key={`p${n++}`}>{inline(para.join(" "), `p${n}`)}</p>);
      para = [];
    }
  };
  const flushList = () => {
    if (list) {
      const Tag = list.ordered ? "ol" : "ul";
      blocks.push(
        <Tag key={`l${n++}`}>
          {list.items.map((it, i) => (
            <li key={i}>{inline(it, `li${n}-${i}`)}</li>
          ))}
        </Tag>,
      );
      list = null;
    }
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    const ul = line.match(/^\s*[-*•]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    const bq = line.match(/^\s*>\s?(.*)$/);
    if (!line.trim()) {
      flushPara();
      flushList();
      flushQuote();
    } else if (bq) {
      flushPara();
      flushList();
      quote.push(bq[1].trim());
    } else if (h) {
      flushPara();
      flushList();
      flushQuote();
      blocks.push(
        <h3 key={`h${n++}`}>{inline(h[2], `h${n}`)}</h3>,
      );
    } else if (ul || ol) {
      flushPara();
      flushQuote();
      const ordered = !!ol;
      if (list && list.ordered !== ordered) flushList();
      list ??= { ordered, items: [] };
      list.items.push((ul ?? ol)![1]);
    } else {
      flushList();
      flushQuote();
      para.push(line.trim());
    }
  }
  flushPara();
  flushList();
  flushQuote();
  return <div className="prose-ai">{blocks}</div>;
}
