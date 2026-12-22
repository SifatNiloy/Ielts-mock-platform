"use client";
import { Send, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, ApiError, fmtDate, useApi } from "@/lib/client";
import type { ChatMessage, CoachState, StudyPlan } from "@/lib/types";
import { bandLabel } from "@/lib/bands";
import { Badge, Button, Card, Empty, ErrorBox, PageHeader, SkillDot, Spinner } from "@/components/ui";
import { Markdown } from "@/components/Markdown";

const SUGGESTIONS = [
  "How do I tell FALSE from NOT GIVEN?",
  "What are my biggest weaknesses right now?",
  "Give me a Task 2 essay structure for band 7+",
  "How can I improve my Speaking fluency quickly?",
  "How should I use the last week before my exam?",
];

export default function CoachPage() {
  const coach = useApi<{ coach: CoachState }>("/api/coach");
  const [plan, setPlan] = useState<StudyPlan | undefined>();
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [planBusy, setPlanBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (coach.data) {
      setPlan(coach.data.coach.plan);
      setChat(coach.data.coach.chat);
    }
  }, [coach.data]);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat, busy]);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    setMsg("");
    setError(null);
    setBusy(true);
    setChat((c) => [...c, { role: "user", text, at: new Date().toISOString() }]);
    try {
      const { reply } = await api<{ reply: ChatMessage }>("/api/coach", { method: "POST", json: { action: "chat", message: text } });
      setChat((c) => [...c, reply]);
    } catch (e) {
      setError(e as ApiError);
    } finally {
      setBusy(false);
    }
  }

  async function buildPlan() {
    setPlanBusy(true);
    setError(null);
    try {
      setPlan((await api<{ plan: StudyPlan }>("/api/coach", { method: "POST", json: { action: "plan" } })).plan);
    } catch (e) {
      setError(e as ApiError);
    } finally {
      setPlanBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Study plan" title="AI Coach"
        subtitle="Your personal IELTS tutor. It reads your results, finds your weak points and builds a plan around your target band and exam date."
        actions={<Button onClick={() => void buildPlan()} loading={planBusy}>{plan ? "Refresh my plan" : "Build my study plan"}</Button>}
      />
      {error && <div className="mb-4"><ErrorBox error={error.message} details={error.details} /></div>}

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          {coach.loading ? <Spinner /> : !plan ? (
            <Empty title="No study plan yet">Press “Build my study plan”. The more tests you take first, the more specific it becomes.</Empty>
          ) : (
            <>
              <Card className="p-6">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-semibold">Where you are</h2>
                  <span className="text-xs text-muted">Updated {fmtDate(plan.createdAt)}</span>
                </div>
                <p className="mt-2 text-[15px]">{plan.summary}</p>
                {plan.predictedBand != null && <p className="mt-3 text-sm text-muted">Estimated current band: <b className="text-ink">{bandLabel(plan.predictedBand)}</b></p>}
              </Card>

              <div>
                <h2 className="mb-3 font-semibold">Your focus areas</h2>
                <div className="stagger space-y-3">
                  {plan.focusAreas.map((f, i) => (
                    <Card key={i} className="p-5">
                      <p className="flex items-center gap-2 font-medium">
                        {f.skill !== "general" ? <SkillDot skill={f.skill} /> : <Badge>general</Badge>} {i + 1}. {f.title}
                      </p>
                      <p className="mt-1 text-sm text-muted">{f.why}</p>
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                        {f.actions.map((a, j) => <li key={j}>{a}</li>)}
                      </ul>
                    </Card>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="mb-3 font-semibold">This week</h2>
                <div className="stagger grid gap-3 md:grid-cols-2">
                  {plan.weeklyPlan.map((d) => (
                    <Card key={d.day} className="p-4">
                      <p className="mb-2 text-sm font-semibold">{d.day}</p>
                      <ul className="space-y-1.5">
                        {d.tasks.map((t, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm">
                            {t.skill !== "general" ? <span className="mt-1.5"><SkillDot skill={t.skill} /></span> : <span className="mt-1.5 size-2.5 rounded-full bg-line-strong" />}
                            <span className="flex-1">{t.link?.startsWith("/") ? <Link href={t.link} className="hover:underline">{t.title}</Link> : t.title}</span>
                            <span className="shrink-0 text-xs text-muted">{t.minutes} min</span>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  ))}
                </div>
              </div>

              {plan.tips.length > 0 && (
                <Card className="p-5">
                  <h2 className="mb-2 font-semibold">Strategy tips for you</h2>
                  <ul className="list-disc space-y-1 pl-5 text-sm">{plan.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
                </Card>
              )}
            </>
          )}
        </div>

        <Card className="flex h-[calc(100vh-9rem)] min-h-[480px] flex-col xl:sticky xl:top-6">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <h2 className="font-semibold">Ask the coach</h2>
            {chat.length > 0 && (
              <Button variant="ghost" size="sm" aria-label="Clear conversation" onClick={async () => { await api("/api/coach", { method: "POST", json: { action: "clear" } }); setChat([]); }}>
                <Trash2 className="size-4" aria-hidden />
              </Button>
            )}
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4" aria-live="polite">
            {chat.length === 0 && (
              <div>
                <p className="mb-3 text-sm text-muted">Ask about strategy, your results, vocabulary, essay structure — anything IELTS.</p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} onClick={() => void send(s)} className="rounded-full border border-line-strong px-3 py-1.5 text-left text-xs transition-[background-color,border-color,color,transform] duration-200 hover:-translate-y-px hover:border-brand hover:bg-brand-50 hover:text-brand active:scale-95">{s}</button>
                  ))}
                </div>
              </div>
            )}
            {chat.map((m, i) => (
              <div key={i} className={m.role === "user" ? "slide-right flex justify-end" : "slide-left flex"}>
                <div className={m.role === "user" ? "max-w-[85%] rounded-md rounded-br-sm bg-brand px-4 py-2 text-sm text-white" : "max-w-[92%] rounded-md rounded-bl-sm bg-bg px-4 py-2 text-sm"}>
                  {m.role === "user" ? m.text : <Markdown text={m.text} />}
                </div>
              </div>
            ))}
            {busy && (
              <div className="dots slide-left rounded-md rounded-bl-sm bg-bg px-4 py-3" role="status" aria-label="Coach is thinking">
                <span /><span /><span />
              </div>
            )}
            <div ref={end} />
          </div>
          <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); void send(msg); }}>
            <input value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Type your question…" aria-label="Message to coach" className="min-w-0 flex-1 rounded-md border border-line-strong px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
            <Button type="submit" disabled={!msg.trim() || busy} aria-label="Send"><Send className="size-4 transition-transform duration-200 group-hover/btn:-translate-y-0.5 group-hover/btn:translate-x-0.5" aria-hidden /></Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
