"use client";
import clsx from "clsx";
import { Check, Flag, X } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import type { ItemResult, QuestionGroup } from "@/lib/types";
import { COMPLETION_TYPES } from "@/lib/types";
import { MapView } from "./MapView";

export interface GroupProps {
  group: QuestionGroup;
  answers: Record<string, string>;
  onChange?: (n: number, v: string) => void;
  results?: Map<number, ItemResult>;
  paragraphLabels?: string[];
  flagged?: Set<number>;
  onFlag?: (n: number) => void;
}

const TFNG = ["TRUE", "FALSE", "NOT GIVEN"];
const YNNG = ["YES", "NO", "NOT GIVEN"];

function range(group: QuestionGroup) {
  const nums = group.questions.map((q) => q.number);
  if (nums.length === 1) return `Question ${nums[0]}`;
  const contiguous = nums.every((n, i) => i === 0 || n === nums[i - 1] + 1);
  return contiguous ? `Questions ${nums[0]}–${nums[nums.length - 1]}` : `Questions ${nums.join(", ")}`;
}

/** Feedback line shown under a question when reviewing results. */
function Feedback({ item }: { item?: ItemResult }) {
  const [open, setOpen] = useState(false);
  if (!item) return null;
  return (
    <div className={clsx("mt-1.5 rounded-lg px-3 py-2 text-sm", item.correct ? "bg-good-bg text-good" : "bg-bad-bg text-bad")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex items-center gap-1 font-medium">
          {item.correct ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}
          {item.correct ? "Correct" : "Incorrect"}
        </span>
        <span className="text-ink/80">
          Your answer: <b>{item.given || "—"}</b>
        </span>
        {!item.correct && (
          <span className="text-ink/80">
            Correct: <b>{item.expected.join(" / ")}</b>
          </span>
        )}
        {(item.explanation || item.evidence) && (
          <button type="button" className="ml-auto text-xs underline" onClick={() => setOpen(!open)}>
            {open ? "Hide" : "Why?"}
          </button>
        )}
      </div>
      {open && (
        <div className="mt-1.5 space-y-1 text-ink/90">
          {item.explanation && <p>{item.explanation}</p>}
          {item.evidence && <p className="italic">“{item.evidence}”</p>}
        </div>
      )}
    </div>
  );
}

function QNum({ n, flagged, onFlag, result }: { n: number; flagged?: boolean; onFlag?: () => void; result?: ItemResult }) {
  return (
    <span className="flex shrink-0 items-start gap-1">
      <span
        className={clsx(
          "grid min-w-7 place-items-center rounded-md px-1.5 py-0.5 text-sm font-semibold tabular-nums",
          result ? (result.correct ? "bg-good text-white" : "bg-bad text-white") : "bg-ink text-white",
        )}
      >
        {n}
      </span>
      {onFlag && (
        <button type="button" onClick={onFlag} aria-label={`${flagged ? "Unflag" : "Flag"} question ${n} for review`} aria-pressed={!!flagged} className={clsx("rounded p-0.5", flagged ? "text-warn" : "text-faint hover:text-ink")}>
          <Flag className="size-3.5" fill={flagged ? "currentColor" : "none"} aria-hidden />
        </button>
      )}
    </span>
  );
}

function Choice({ checked, onClick, disabled, children, kind = "radio" }: { checked: boolean; onClick: () => void; disabled?: boolean; children: ReactNode; kind?: "radio" | "checkbox" }) {
  return (
    <button
      type="button"
      role={kind}
      aria-checked={checked}
      disabled={disabled}
      onClick={onClick}
      className={clsx(
        "flex w-full items-start gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors",
        checked ? "border-brand bg-brand-50" : "border-line bg-surface hover:border-line-strong hover:bg-bg",
        disabled && "cursor-default",
      )}
    >
      <span className={clsx("mt-0.5 grid size-4 shrink-0 place-items-center border", kind === "radio" ? "rounded-full" : "rounded", checked ? "border-brand bg-brand" : "border-line-strong")}>
        {checked && <span className={clsx("bg-white", kind === "radio" ? "size-1.5 rounded-full" : "size-2 rounded-[1px]")} />}
      </span>
      <span>{children}</span>
    </button>
  );
}

const selectCls = "rounded-lg border border-line-strong bg-surface px-2 py-1.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

function GapInput({ n, value, onChange, result, bank, width = 150 }: { n: number; value: string; onChange?: (v: string) => void; result?: ItemResult; bank?: { key: string; text: string }[]; width?: number }) {
  const state = result ? (result.correct ? "ok" : "bad") : "idle";
  const common = clsx(
    "mx-1 inline-block rounded-md border px-2 py-0.5 align-baseline text-[15px] outline-none",
    state === "idle" && "border-line-strong bg-white focus:border-brand focus:ring-2 focus:ring-brand/20",
    state === "ok" && "border-good bg-good-bg",
    state === "bad" && "border-bad bg-bad-bg",
  );
  if (bank) {
    return (
      <select id={`q-${n}`} aria-label={`Question ${n}`} className={common} value={value} disabled={!onChange} onChange={(e) => onChange?.(e.target.value)}>
        <option value="">{n}</option>
        {bank.map((o) => (
          <option key={o.key} value={o.key}>
            {o.key} — {o.text}
          </option>
        ))}
      </select>
    );
  }
  return (
    <input
      id={`q-${n}`}
      aria-label={`Question ${n}`}
      placeholder={String(n)}
      className={clsx(common, "placeholder:font-semibold placeholder:text-faint")}
      style={{ width }}
      value={value}
      readOnly={!onChange}
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      onChange={(e) => onChange?.(e.target.value)}
    />
  );
}

/** Splits text on [[n]] gap markers. */
function withGaps(text: string, render: (n: number) => ReactNode): ReactNode[] {
  return text.split(/(\[\[\d+\]\])/g).map((part, i) => {
    const m = part.match(/^\[\[(\d+)\]\]$/);
    return m ? <Fragment key={i}>{render(Number(m[1]))}</Fragment> : <Fragment key={i}>{part}</Fragment>;
  });
}

export function QuestionGroupView(props: GroupProps) {
  const { group, answers, onChange, results, paragraphLabels, flagged, onFlag } = props;
  const ans = (n: number) => answers[n] ?? "";
  const set = (n: number, v: string) => onChange?.(n, v);
  const bank = group.options && COMPLETION_TYPES.includes(group.type) ? group.options : undefined;
  const wordWidth = group.maxWords && group.maxWords > 1 ? 190 : 130;
  const gap = (n: number) => <GapInput n={n} value={ans(n)} onChange={onChange && ((v) => set(n, v))} result={results?.get(n)} bank={bank} width={wordWidth} />;

  const header = (
    <div className="mb-3">
      <h3 className="text-[15px] font-semibold">{range(group)}</h3>
      <p className="mt-0.5 text-sm text-ink/85">{group.instructions}</p>
    </div>
  );

  const optionsBox = group.options && !bank && group.type !== "mcq_multi" && group.type !== "map_labelling" && (
    <div className="mb-3 rounded-lg border border-line-strong bg-bg px-4 py-3 text-sm">
      {group.optionsTitle && <p className="mb-1.5 font-semibold">{group.optionsTitle}</p>}
      <ul className="space-y-1">
        {group.options.map((o) => (
          <li key={o.key} className="flex gap-3">
            <b className="w-6 shrink-0">{o.key}</b>
            <span>{o.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );

  const bankBox = bank && (
    <div className="mb-3 rounded-lg border border-line-strong bg-bg px-4 py-3 text-sm">
      {group.optionsTitle && <p className="mb-1.5 font-semibold">{group.optionsTitle}</p>}
      <ul className="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3">
        {bank.map((o) => (
          <li key={o.key} className="flex gap-2">
            <b className="w-5 shrink-0">{o.key}</b>
            <span>{o.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );

  const completionFeedback = results && (
    <ul className="mt-3 grid gap-1 sm:grid-cols-2">
      {group.questions.map((q) => {
        const r = results.get(q.number);
        return r ? (
          <li key={q.number} className={clsx("rounded-lg px-3 py-1.5 text-sm", r.correct ? "bg-good-bg text-good" : "bg-bad-bg text-bad")}>
            <b>{q.number}.</b> {r.correct ? <>{r.given}</> : <>
              <s className="opacity-70">{r.given || "(blank)"}</s> → <b>{r.expected.join(" / ")}</b>
            </>}
            {r.evidence && !r.correct && <div className="mt-0.5 text-xs italic text-ink/70">“{r.evidence}”</div>}
          </li>
        ) : null;
      })}
    </ul>
  );

  // ───────── Rendering by type ─────────
  let body: ReactNode = null;

  if (group.type === "tfng" || group.type === "ynng") {
    const opts = group.type === "tfng" ? TFNG : YNNG;
    body = (
      <div className="space-y-4">
        {group.questions.map((q) => (
          <div key={q.number} id={`q-${q.number}`} className="scroll-mt-24">
            <div className="flex gap-3">
              <QNum n={q.number} flagged={flagged?.has(q.number)} onFlag={onFlag && (() => onFlag(q.number))} result={results?.get(q.number)} />
              <p className="pt-0.5">{q.text}</p>
            </div>
            <div className="ml-10 mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={`Question ${q.number}`}>
              {opts.map((o) => (
                <button
                  key={o}
                  type="button"
                  role="radio"
                  aria-checked={ans(q.number) === o}
                  disabled={!onChange}
                  onClick={() => set(q.number, ans(q.number) === o ? "" : o)}
                  className={clsx(
                    "rounded-lg border px-3 py-1.5 text-sm font-medium transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96]",
                    ans(q.number) === o ? "border-brand bg-brand text-white" : "border-line-strong bg-surface hover:bg-brand-50",
                  )}
                >
                  {o}
                </button>
              ))}
            </div>
            <div className="ml-10">
              <Feedback item={results?.get(q.number)} />
            </div>
          </div>
        ))}
      </div>
    );
  } else if (group.type === "mcq") {
    body = (
      <div className="space-y-6">
        {group.questions.map((q) => (
          <div key={q.number} id={`q-${q.number}`} className="scroll-mt-24">
            <div className="mb-2 flex gap-3">
              <QNum n={q.number} flagged={flagged?.has(q.number)} onFlag={onFlag && (() => onFlag(q.number))} result={results?.get(q.number)} />
              <p className="pt-0.5 font-medium">{q.text}</p>
            </div>
            <div className="ml-10 space-y-1.5" role="radiogroup" aria-label={`Question ${q.number}`}>
              {(q.options ?? []).map((o) => (
                <Choice key={o.key} checked={ans(q.number) === o.key} disabled={!onChange} onClick={() => set(q.number, ans(q.number) === o.key ? "" : o.key)}>
                  <b className="mr-2">{o.key}</b>
                  {o.text}
                </Choice>
              ))}
            </div>
            <div className="ml-10">
              <Feedback item={results?.get(q.number)} />
            </div>
          </div>
        ))}
      </div>
    );
  } else if (group.type === "mcq_multi") {
    const nums = group.questions.map((q) => q.number);
    const selected = nums.map((n) => ans(n)).filter(Boolean);
    const toggle = (key: string) => {
      if (!onChange) return;
      const idx = nums.findIndex((n) => ans(n) === key);
      if (idx >= 0) return set(nums[idx], "");
      const free = nums.find((n) => !ans(n));
      if (free != null) set(free, key);
    };
    body = (
      <div id={`q-${nums[0]}`} className="scroll-mt-24">
        <div className="mb-2 flex gap-3">
          <span className="flex gap-1">
            {nums.map((n) => (
              <QNum key={n} n={n} flagged={flagged?.has(n)} onFlag={onFlag && (() => onFlag(n))} result={results?.get(n)} />
            ))}
          </span>
          <p className="pt-0.5 font-medium">{group.questions[0].text}</p>
        </div>
        <div className="ml-2 space-y-1.5">
          {(group.options ?? []).map((o) => (
            <Choice key={o.key} kind="checkbox" checked={selected.includes(o.key)} disabled={!onChange || (!selected.includes(o.key) && selected.length >= nums.length)} onClick={() => toggle(o.key)}>
              <b className="mr-2">{o.key}</b>
              {o.text}
            </Choice>
          ))}
        </div>
        {results && (
          <div className="mt-2 space-y-1">
            {nums.map((n) => (
              <Feedback key={n} item={results.get(n)} />
            ))}
          </div>
        )}
      </div>
    );
  } else if (group.type.startsWith("matching_") || group.type === "map_labelling") {
    const keys =
      group.type === "matching_information"
        ? (paragraphLabels?.length ? paragraphLabels : "ABCDEFGH".split(""))
        : (group.options ?? []).map((o) => o.key);
    body = (
      <div>
        {group.type === "map_labelling" && group.map && (
          <div className="mx-auto mb-4 max-w-xl">
            <MapView map={group.map} />
          </div>
        )}
        {optionsBox}
        <div className="space-y-2.5">
          {group.questions.map((q) => (
            <div key={q.number} id={`q-${q.number}`} className="scroll-mt-24">
              <div className="flex items-start gap-3">
                <QNum n={q.number} flagged={flagged?.has(q.number)} onFlag={onFlag && (() => onFlag(q.number))} result={results?.get(q.number)} />
                <p className="min-w-0 flex-1 pt-0.5">{q.text}</p>
                <select aria-label={`Question ${q.number}`} className={selectCls} value={ans(q.number)} disabled={!onChange} onChange={(e) => set(q.number, e.target.value)}>
                  <option value="">—</option>
                  {keys.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ml-10">
                <Feedback item={results?.get(q.number)} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  } else if (group.type === "sentence_completion") {
    body = (
      <div className="space-y-3">
        {bankBox}
        {group.questions.map((q) => (
          <div key={q.number} className="flex gap-3 scroll-mt-24">
            <QNum n={q.number} flagged={flagged?.has(q.number)} onFlag={onFlag && (() => onFlag(q.number))} result={results?.get(q.number)} />
            <p className="leading-8">{withGaps(q.text ?? `[[${q.number}]]`, gap)}</p>
          </div>
        ))}
        {completionFeedback}
      </div>
    );
  } else if (group.type === "short_answer") {
    body = (
      <div className="space-y-3">
        {group.questions.map((q) => (
          <div key={q.number} className="flex items-start gap-3 scroll-mt-24">
            <QNum n={q.number} flagged={flagged?.has(q.number)} onFlag={onFlag && (() => onFlag(q.number))} result={results?.get(q.number)} />
            <p className="pt-0.5">{q.text}</p>
            <span className="ml-auto">{gap(q.number)}</span>
          </div>
        ))}
        {completionFeedback}
      </div>
    );
  } else if (group.type === "table_completion" && group.table) {
    body = (
      <div>
        {bankBox}
        {group.contentTitle && <p className="mb-2 font-semibold">{group.contentTitle}</p>}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {group.table.headers.map((h, i) => (
                  <th key={i} className="border border-line-strong bg-bg px-3 py-2 text-left font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {group.table.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j} className="border border-line-strong px-3 py-2 leading-8">
                      {withGaps(c, gap)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {completionFeedback}
      </div>
    );
  } else {
    // note / form / summary / flow chart: one line per item in group.content
    const lines = (group.content ?? "").split("\n").filter((l) => l.trim().length);
    const isFlow = group.type === "flow_chart_completion";
    body = (
      <div>
        {bankBox}
        <div className={clsx("rounded-xl border border-line-strong px-5 py-4", group.type === "form_completion" && "bg-bg")}>
          {group.contentTitle && <p className="mb-2 text-center text-[15px] font-bold">{group.contentTitle}</p>}
          {group.type === "summary_completion" ? (
            <p className="leading-9">{withGaps(group.content ?? "", gap)}</p>
          ) : (
            <div className={clsx("space-y-1", isFlow && "mx-auto max-w-lg space-y-0")}>
              {lines.map((l, i) => {
                if (isFlow)
                  return (
                    <div key={i} className="flex flex-col items-center">
                      <div className="w-full rounded-lg border border-line-strong bg-white px-4 py-2 text-center leading-8">{withGaps(l, gap)}</div>
                      {i < lines.length - 1 && <span aria-hidden className="text-lg leading-none text-faint">↓</span>}
                    </div>
                  );
                if (l.startsWith("# ")) return <p key={i} className="pt-2 font-semibold">{withGaps(l.slice(2), gap)}</p>;
                const bullet = l.startsWith("- ");
                return (
                  <p key={i} className={clsx("leading-8", bullet && "flex gap-2 pl-3")}>
                    {bullet && <span aria-hidden>•</span>}
                    <span>{withGaps(bullet ? l.slice(2) : l, gap)}</span>
                  </p>
                );
              })}
            </div>
          )}
        </div>
        {completionFeedback}
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-5" aria-label={range(group)}>
      {header}
      {body}
    </section>
  );
}
