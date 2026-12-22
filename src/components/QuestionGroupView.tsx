"use client";
import clsx from "clsx";
import { Check, X } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import type { ItemResult, Option, QuestionGroup } from "@/lib/types";
import { COMPLETION_TYPES } from "@/lib/types";
import { MapView } from "./MapView";
import { CheckMark, Radio } from "./exam/common";

export interface GroupProps {
  group: QuestionGroup;
  answers: Record<string, string>;
  onChange?: (n: number, v: string) => void;
  results?: Map<number, ItemResult>;
  paragraphLabels?: string[];
  /** The question the test taker is on (shown in blue). */
  current?: number;
  /** Kept for compatibility; review marks are set from the footer. */
  flagged?: Set<number>;
  onFlag?: (n: number) => void;
}

const TFNG = ["TRUE", "FALSE", "NOT GIVEN"];
const YNNG = ["YES", "NO", "NOT GIVEN"];
/** Matching tasks answered by dragging an option into a box, as in the computer-delivered test. */
const DRAG_TYPES = new Set(["matching_headings", "matching_features", "matching_sentence_endings"]);

function range(group: QuestionGroup) {
  const nums = group.questions.map((q) => q.number);
  if (nums.length === 1) return `Question ${nums[0]}`;
  const contiguous = nums.every((n, i) => i === 0 || n === nums[i - 1] + 1);
  return contiguous ? `Questions ${nums[0]}–${nums[nums.length - 1]}` : `Questions ${nums.join(", ")}`;
}

/** Bolds capitalised runs such as "NO MORE THAN TWO WORDS", "TRUE" or "NOT GIVEN", as the exam does. */
function emphasize(text: string): ReactNode[] {
  return text.split(/(\b[A-Z]{2,}(?:[\s/]+(?:[A-Z]{2,}|A|I)\b)*)/g).map((p, i) => (i % 2 ? <b key={i}>{p}</b> : <Fragment key={i}>{p}</Fragment>));
}

/** Feedback line shown under a question when reviewing results. */
function Feedback({ item, n }: { item?: ItemResult; n?: number }) {
  const [open, setOpen] = useState(false);
  if (!item) return null;
  return (
    <div className={clsx("mt-1.5 rounded-[3px] px-3 py-2 font-sans text-sm", item.correct ? "bg-good-bg text-good" : "bg-bad-bg text-bad")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex items-center gap-1 font-semibold">
          {item.correct ? <Check className="size-4" aria-hidden /> : <X className="size-4" aria-hidden />}
          {n != null && <span>{n}.</span>}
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

function QNum({ n, current, result }: { n: number; current?: boolean; result?: ItemResult }) {
  return (
    <span
      className={clsx(
        "inline-grid h-[1.6em] min-w-[1.8em] shrink-0 place-items-center border px-1 font-bold tabular-nums",
        result ? (result.correct ? "border-good bg-good text-white" : "border-bad bg-bad text-white") : current ? "border-exam-accent bg-exam-accent text-exam-accent-fg" : "border-exam-fg",
      )}
    >
      {n}
    </span>
  );
}

function ChoiceRow({ checked, onClick, disabled, children, kind = "radio", label, mark }: { checked: boolean; onClick: () => void; disabled?: boolean; children: ReactNode; kind?: "radio" | "checkbox"; label?: string; mark?: "correct" | "wrong" }) {
  return (
    <button
      type="button"
      role={kind}
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={clsx(
        "flex w-full items-start gap-3 px-2 py-1.5 text-left",
        mark === "correct" ? "bg-good-bg text-ink" : mark === "wrong" ? "bg-bad-bg text-ink" : checked ? "bg-exam-accent-soft" : "hover:bg-exam-soft",
        disabled && "cursor-default",
        disabled && !mark && "hover:bg-transparent",
      )}
    >
      <span className="pt-[0.25em]">{kind === "radio" ? <Radio checked={checked} /> : <CheckMark checked={checked} />}</span>
      <span className="flex-1">{children}</span>
      {mark === "correct" && <Check className="mt-[0.2em] size-[1em] shrink-0 text-good" aria-label="Correct answer" />}
      {mark === "wrong" && <X className="mt-[0.2em] size-[1em] shrink-0 text-bad" aria-label="Your answer, wrong" />}
    </button>
  );
}

/** In results: green for the right option, red for a wrong pick. */
function markFor(r: ItemResult | undefined, value: string): "correct" | "wrong" | undefined {
  if (!r) return undefined;
  const norm = (x: string) => x.trim().toUpperCase();
  if (r.expected.some((e) => norm(e) === norm(value))) return "correct";
  if (!r.correct && norm(r.given) === norm(value)) return "wrong";
  return undefined;
}

function GapInput({ n, value, onChange, result, width, current, numbered = true }: { n: number; value: string; onChange?: (v: string) => void; result?: ItemResult; width: string; current?: boolean; numbered?: boolean }) {
  const state = result ? (result.correct ? "ok" : "bad") : "idle";
  return (
    <input
      id={`q-${n}`}
      data-q={n}
      aria-label={`Question ${n}`}
      placeholder={numbered ? String(n) : ""}
      className={clsx(
        "x-gap mx-1 inline-block h-[1.8em] rounded-[2px] border bg-exam-input px-1.5 align-baseline text-exam-fg outline-none",
        state === "idle" && (current ? "border-2 border-exam-accent" : "border-exam-fg focus:border-2 focus:border-exam-accent"),
        state === "ok" && "border-good bg-good-bg text-ink",
        state === "bad" && "border-bad bg-bad-bg text-ink",
      )}
      style={{ width }}
      value={value}
      readOnly={!onChange}
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="off"
      spellCheck={false}
      onChange={(e) => onChange?.(e.target.value)}
    />
  );
}

// ───────── Drag and drop (with click-to-place for touch and keyboard) ─────────

interface DragCtx {
  options: Option[];
  picked: string | null;
  setPicked: (k: string | null) => void;
  set: (n: number, v: string) => void;
  readOnly: boolean;
}

function OptionList({ ctx, title, used, oneUse }: { ctx: DragCtx; title?: string; used: Set<string>; oneUse: boolean }) {
  const short = ctx.options.every((o) => o.text.length <= 28);
  return (
    <div
      className="mb-4 border border-exam-line bg-exam-soft p-3"
      onDragOver={(e) => !ctx.readOnly && e.preventDefault()}
      onDrop={(e) => {
        // Dropping an answer back on the list removes it from its box.
        const from = e.dataTransfer.getData("text/x-from");
        if (from) ctx.set(Number(from), "");
      }}
    >
      {title && <p className="mb-2 font-bold">{title}</p>}
      <div className={clsx("gap-1.5", short ? "flex flex-wrap" : "flex flex-col")}>
        {ctx.options.map((o) => {
          const isPicked = ctx.picked === o.key;
          return (
            <button
              key={o.key}
              type="button"
              draggable={!ctx.readOnly}
              disabled={ctx.readOnly}
              onDragStart={(e) => {
                e.dataTransfer.setData("text/x-opt", o.key);
                e.dataTransfer.effectAllowed = "move";
                ctx.setPicked(null);
              }}
              onClick={() => ctx.setPicked(isPicked ? null : o.key)}
              aria-pressed={isPicked}
              title={ctx.readOnly ? undefined : "Drag into a box, or click and then click a box"}
              className={clsx(
                "flex items-start gap-2 border bg-exam-bg px-2.5 py-1 text-left",
                !ctx.readOnly && "cursor-grab active:cursor-grabbing",
                isPicked ? "border-exam-accent outline-2 outline-exam-accent" : "border-exam-fg/60 hover:border-exam-fg",
                oneUse && used.has(o.key) && !isPicked && "opacity-45",
              )}
            >
              <b className="shrink-0">{o.key}</b>
              {o.text && <span>{o.text}</span>}
            </button>
          );
        })}
      </div>
      {!ctx.readOnly && <p className="mt-2 text-[0.82em] text-exam-muted">Drag an answer into a box, or click an answer and then click the box.</p>}
    </div>
  );
}

function DropSlot({ n, ctx, value, current, result, block, textOnly }: { n: number; ctx: DragCtx; value: string; current?: boolean; result?: ItemResult; block?: boolean; textOnly?: boolean }) {
  const [over, setOver] = useState(false);
  const opt = ctx.options.find((o) => o.key === value);
  const place = () => {
    if (ctx.readOnly || !ctx.picked) return;
    ctx.set(n, ctx.picked);
    ctx.setPicked(null);
  };
  return (
    <span
      id={`q-${n}`}
      data-q={n}
      role="button"
      tabIndex={ctx.readOnly ? -1 : 0}
      aria-label={`Question ${n}: ${opt ? `${opt.key} ${opt.text}` : "empty"}`}
      onDragOver={(e) => {
        if (ctx.readOnly) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const k = e.dataTransfer.getData("text/x-opt");
        const from = Number(e.dataTransfer.getData("text/x-from") || 0);
        if (!k) return;
        ctx.set(n, k);
        if (from && from !== n) ctx.set(from, "");
      }}
      onClick={place}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), place())}
      className={clsx(
        "mx-1 items-center gap-1.5 border px-1.5 align-middle",
        block ? "flex min-h-[2em] w-full" : "inline-flex min-h-[1.8em] min-w-[7em] max-w-full",
        result
          ? result.correct
            ? "border-good bg-good-bg text-ink"
            : "border-bad bg-bad-bg text-ink"
          : clsx("bg-exam-input", !opt && "border-dashed", current || over ? "border-2 border-exam-accent" : "border-exam-fg"),
        !result && ctx.picked && !ctx.readOnly && "cursor-pointer",
      )}
    >
      {opt ? (
        <span
          draggable={!ctx.readOnly}
          onDragStart={(e) => {
            e.dataTransfer.setData("text/x-opt", opt.key);
            e.dataTransfer.setData("text/x-from", String(n));
          }}
          className={clsx("min-w-0 py-0.5", !ctx.readOnly && "cursor-grab")}
        >
          {textOnly ? (
            opt.text || opt.key
          ) : (
            <>
              <b>{opt.key}</b>
              {opt.text && <span> {opt.text}</span>}
            </>
          )}
        </span>
      ) : (
        <b className="mx-auto opacity-80">{n}</b>
      )}
      {opt && !ctx.readOnly && (
        <button
          type="button"
          aria-label={`Clear question ${n}`}
          onClick={(e) => {
            e.stopPropagation();
            ctx.set(n, "");
          }}
          className="ml-auto shrink-0 p-0.5 hover:bg-exam-soft"
        >
          <X className="size-[0.9em]" aria-hidden />
        </button>
      )}
    </span>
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
  const { group, answers, onChange, results, paragraphLabels, current } = props;
  const [picked, setPicked] = useState<string | null>(null);
  const ans = (n: number) => answers[n] ?? "";
  const set = (n: number, v: string) => onChange?.(n, v);
  const bank = group.options && COMPLETION_TYPES.includes(group.type) ? group.options : undefined;
  const wordWidth = group.maxWords && group.maxWords > 1 ? "11em" : "8em";
  const readOnly = !onChange;
  const ctx: DragCtx = { options: group.options ?? [], picked, setPicked, set, readOnly };
  const used = new Set(group.questions.map((q) => ans(q.number)).filter(Boolean));

  const gap = (n: number) =>
    bank ? (
      <DropSlot n={n} ctx={ctx} value={ans(n)} current={current === n} result={results?.get(n)} textOnly />
    ) : (
      <GapInput n={n} value={ans(n)} onChange={onChange && ((v) => set(n, v))} result={results?.get(n)} width={wordWidth} current={current === n} />
    );

  const header = (
    <div className="mb-4">
      <h3 className="font-bold">{range(group)}</h3>
      <p className="mt-0.5">{emphasize(group.instructions)}</p>
    </div>
  );

  const bankBox = bank && <OptionList ctx={{ ...ctx, options: bank }} title={group.optionsTitle} used={used} oneUse />;

  const completionFeedback = results && (
    <ul className="mt-3 grid gap-1 font-sans sm:grid-cols-2">
      {group.questions.map((q) => {
        const r = results.get(q.number);
        return r ? (
          <li key={q.number} className={clsx("rounded-[3px] px-3 py-1.5 text-sm", r.correct ? "bg-good-bg text-good" : "bg-bad-bg text-bad")}>
            <b>{q.number}.</b>{" "}
            {r.correct ? (
              <>{r.given}</>
            ) : (
              <>
                <s className="opacity-70">{r.given || "(blank)"}</s> → <b>{r.expected.join(" / ")}</b>
              </>
            )}
            {r.evidence && !r.correct && <div className="mt-0.5 text-xs italic text-ink/70">“{r.evidence}”</div>}
          </li>
        ) : null;
      })}
    </ul>
  );

  const gridFeedback = results && (
    <div className="mt-2 space-y-1">
      {group.questions.map((q) => (
        <Feedback key={q.number} n={q.number} item={results.get(q.number)} />
      ))}
    </div>
  );

  // ───────── Rendering by type ─────────
  let body: ReactNode = null;

  if (group.type === "tfng" || group.type === "ynng") {
    const opts = group.type === "tfng" ? TFNG : YNNG;
    body = (
      <div className="space-y-5">
        {group.questions.map((q) => (
          <div key={q.number} id={`q-${q.number}`} data-q={q.number} className="scroll-mt-24">
            <div className="flex gap-3">
              <QNum n={q.number} current={current === q.number} result={results?.get(q.number)} />
              <p>{q.text}</p>
            </div>
            <div className="ml-[2.4em] mt-1 flex flex-col" role="radiogroup" aria-label={`Question ${q.number}`}>
              {opts.map((o) => (
                <ChoiceRow key={o} checked={ans(q.number) === o} disabled={readOnly} mark={markFor(results?.get(q.number), o)} onClick={() => set(q.number, ans(q.number) === o ? "" : o)}>
                  {o}
                </ChoiceRow>
              ))}
            </div>
            <div className="ml-[2.4em]">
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
          <div key={q.number} id={`q-${q.number}`} data-q={q.number} className="scroll-mt-24">
            <div className="mb-1 flex gap-3">
              <QNum n={q.number} current={current === q.number} result={results?.get(q.number)} />
              <p>{q.text}</p>
            </div>
            <div className="ml-[2.4em] flex flex-col" role="radiogroup" aria-label={`Question ${q.number}`}>
              {(q.options ?? []).map((o) => (
                <ChoiceRow key={o.key} checked={ans(q.number) === o.key} disabled={readOnly} mark={markFor(results?.get(q.number), o.key)} onClick={() => set(q.number, ans(q.number) === o.key ? "" : o.key)}>
                  <b className="mr-2">{o.key}</b>
                  {o.text}
                </ChoiceRow>
              ))}
            </div>
            <div className="ml-[2.4em]">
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
      if (readOnly) return;
      const idx = nums.findIndex((n) => ans(n) === key);
      if (idx >= 0) return set(nums[idx], "");
      const free = nums.find((n) => !ans(n));
      if (free != null) set(free, key);
    };
    body = (
      <div id={`q-${nums[0]}`} data-q={nums[0]} data-qall={nums.join(" ")} className="scroll-mt-24">
        <div className="mb-1 flex gap-3">
          <span className="flex gap-1">
            {nums.map((n) => (
              <QNum key={n} n={n} current={current === n} result={results?.get(n)} />
            ))}
          </span>
          <p>{group.questions[0].text}</p>
        </div>
        <div className="flex flex-col">
          {(group.options ?? []).map((o) => (
            <ChoiceRow
              key={o.key}
              kind="checkbox"
              checked={selected.includes(o.key)}
              disabled={readOnly || (!selected.includes(o.key) && selected.length >= nums.length)}
              mark={results ? (nums.some((n) => results.get(n)?.expected.includes(o.key)) ? "correct" : selected.includes(o.key) ? "wrong" : undefined) : undefined}
              onClick={() => toggle(o.key)}
            >
              <b className="mr-2">{o.key}</b>
              {o.text}
            </ChoiceRow>
          ))}
        </div>
        {results && (
          <div className="mt-2 space-y-1">
            {nums.map((n) => (
              <Feedback key={n} n={n} item={results.get(n)} />
            ))}
          </div>
        )}
      </div>
    );
  } else if (DRAG_TYPES.has(group.type) && group.options?.length) {
    body = (
      <div>
        <OptionList ctx={ctx} title={group.optionsTitle} used={used} oneUse={group.type === "matching_headings"} />
        <div className="space-y-3">
          {group.questions.map((q) => (
            <div key={q.number} className="scroll-mt-24">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="min-w-0 flex-1 basis-56">{q.text}</span>
                <span className="min-w-0 flex-[2] basis-64">
                  <DropSlot n={q.number} ctx={ctx} value={ans(q.number)} current={current === q.number} result={results?.get(q.number)} block />
                </span>
              </div>
              <Feedback item={results?.get(q.number)} />
            </div>
          ))}
        </div>
      </div>
    );
  } else if (group.type.startsWith("matching_") || group.type === "map_labelling") {
    // Radio-button grid: one row per question, one column per letter.
    const keys = group.type === "matching_information" ? (paragraphLabels?.length ? paragraphLabels : "ABCDEFGH".split("")) : (group.options ?? []).map((o) => o.key);
    const legend = group.type !== "matching_information" && group.type !== "map_labelling" && group.options?.some((o) => o.text);
    body = (
      <div>
        {group.type === "map_labelling" && group.map && (
          <div className="mx-auto mb-4 max-w-xl">
            <MapView map={group.map} />
          </div>
        )}
        {legend && (
          <div className="mb-4 border border-exam-line bg-exam-soft px-4 py-3">
            {group.optionsTitle && <p className="mb-1.5 font-bold">{group.optionsTitle}</p>}
            <ul className="space-y-0.5">
              {group.options!.map((o) => (
                <li key={o.key} className="flex gap-3">
                  <b className="w-6 shrink-0">{o.key}</b>
                  <span>{o.text}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="border-collapse">
            <thead>
              <tr>
                <th className="border border-exam-line" />
                {keys.map((k) => (
                  <th key={k} className="min-w-[2.4em] border border-exam-line px-2 py-1 text-center font-bold">
                    {k}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {group.questions.map((q) => (
                <tr key={q.number} id={`q-${q.number}`} data-q={q.number} className={clsx("scroll-mt-24", current === q.number && "bg-exam-accent-soft")}>
                  <td className="border border-exam-line px-2 py-1.5">
                    <span className="flex items-start gap-2.5">
                      <QNum n={q.number} current={current === q.number} result={results?.get(q.number)} />
                      <span>{q.text}</span>
                    </span>
                  </td>
                  {keys.map((k) => (
                    <td key={k} className="border border-exam-line p-0 text-center">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={ans(q.number) === k}
                        aria-label={`Question ${q.number}: ${k}`}
                        disabled={readOnly}
                        onClick={() => set(q.number, ans(q.number) === k ? "" : k)}
                        className={clsx("grid min-h-[2.2em] w-full place-items-center", !readOnly && "hover:bg-exam-soft", results?.get(q.number)?.expected.includes(k) && "bg-good-bg")}
                      >
                        <Radio checked={ans(q.number) === k} />
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {gridFeedback}
      </div>
    );
  } else if (group.type === "sentence_completion") {
    body = (
      <div className="space-y-3">
        {bankBox}
        {group.questions.map((q) => (
          <p key={q.number} className="scroll-mt-24 leading-[2.2]">
            {withGaps(q.text ?? `[[${q.number}]]`, gap)}
          </p>
        ))}
        {completionFeedback}
      </div>
    );
  } else if (group.type === "short_answer") {
    body = (
      <div className="space-y-3">
        {group.questions.map((q) => (
          <div key={q.number} className="flex flex-wrap items-center gap-x-3 gap-y-1 scroll-mt-24">
            <QNum n={q.number} current={current === q.number} result={results?.get(q.number)} />
            <span className="min-w-0 flex-1">{q.text}</span>
            <GapInput n={q.number} value={ans(q.number)} onChange={onChange && ((v) => set(q.number, v))} result={results?.get(q.number)} width={wordWidth} current={current === q.number} numbered={false} />
          </div>
        ))}
        {completionFeedback}
      </div>
    );
  } else if (group.type === "table_completion" && group.table) {
    body = (
      <div>
        {bankBox}
        {group.contentTitle && <p className="mb-2 text-center font-bold">{group.contentTitle}</p>}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                {group.table.headers.map((h, i) => (
                  <th key={i} className="border border-exam-fg/60 px-3 py-2 text-left font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {group.table.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j} className="border border-exam-fg/60 px-3 py-2 leading-[2.2]">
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
        <div className="border border-exam-fg/60 px-5 py-4">
          {group.contentTitle && <p className="mb-2 text-center font-bold">{group.contentTitle}</p>}
          {group.type === "summary_completion" ? (
            <p className="leading-[2.3]">{withGaps(group.content ?? "", gap)}</p>
          ) : (
            <div className={clsx("space-y-1", isFlow && "mx-auto max-w-lg space-y-0")}>
              {lines.map((l, i) => {
                if (isFlow)
                  return (
                    <div key={i} className="flex flex-col items-center">
                      <div className="w-full border border-exam-fg/60 px-4 py-2 text-center leading-[2.2]">{withGaps(l, gap)}</div>
                      {i < lines.length - 1 && (
                        <span aria-hidden className="text-lg leading-none">
                          ↓
                        </span>
                      )}
                    </div>
                  );
                if (l.startsWith("# ")) return <p key={i} className="pt-2 font-bold">{withGaps(l.slice(2), gap)}</p>;
                const bullet = l.startsWith("- ");
                return (
                  <p key={i} className={clsx("leading-[2.2]", bullet && "flex gap-2 pl-3")}>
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
    <section className="x-content" aria-label={range(group)}>
      {header}
      {body}
    </section>
  );
}
