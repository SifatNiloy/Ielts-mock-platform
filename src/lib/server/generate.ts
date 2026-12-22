import "server-only";
import { z } from "zod";
import { generateJson } from "./gemini";
import { avoidText, pickFresh, withFreshness } from "./fresh";
import {
  GroupS,
  ListeningPartS,
  ReadingSectionS,
  SpeakingS,
  WritingS,
} from "./schemas";
import { newId } from "./db";
import { normalize } from "../scoring";
import type {
  ListeningContent,
  ListeningPart,
  Module,
  QType,
  QuestionGroup,
  ReadingContent,
  ReadingSection,
  SpeakingContent,
  TestRecord,
  WritingContent,
} from "../types";
import { COMPLETION_TYPES, QTYPE_LABEL } from "../types";

// ───────────────────────── helpers ─────────────────────────
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = <T,>(arr: T[]) => [...arr].sort(() => Math.random() - 0.5);

type Plan = { type: QType; count: number }[];

export function parseWordLimit(instr: string): { maxWords?: number; allowNumber?: boolean } {
  const u = instr.toUpperCase();
  const allowNumber = /AND\/OR A NUMBER|AND \/ OR A NUMBER|OR A NUMBER/.test(u);
  const words: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4 };
  const m = u.match(/(?:NO MORE THAN|ONLY)\s+(ONE|TWO|THREE|FOUR)\s+WORDS?/) || u.match(/\b(ONE|TWO|THREE|FOUR)\s+WORDS?\b/);
  if (m) return { maxWords: words[m[1]], allowNumber };
  if (/A NUMBER/.test(u)) return { maxWords: 0, allowNumber: true };
  return {};
}

const TFNG_SET = new Set(["TRUE", "FALSE", "NOT GIVEN"]);
const YNNG_SET = new Set(["YES", "NO", "NOT GIVEN"]);

/** Clean up AI output into the canonical shape the UI expects. */
function normalizeGroups(groups: z.infer<typeof GroupS>[]): QuestionGroup[] {
  return groups.map((g) => {
    const group: QuestionGroup = { ...g, id: newId("g") } as QuestionGroup;
    if (COMPLETION_TYPES.includes(group.type) && group.maxWords == null) {
      Object.assign(group, parseWordLimit(group.instructions));
    }
    if (group.type === "tfng" || group.type === "ynng") {
      group.questions = group.questions.map((q) => ({
        ...q,
        answer: q.answer.map((a) => {
          const u = a.toUpperCase().trim();
          if (u === "T") return "TRUE";
          if (u === "F") return "FALSE";
          if (u === "Y") return "YES";
          if (u === "N") return "NO";
          if (u === "NG") return "NOT GIVEN";
          return u;
        }),
      }));
    }
    if (group.type === "map_labelling" && group.map?.markers && !group.options?.length) {
      group.options = group.map.markers.map((m) => ({ key: m.label, text: m.label }));
    }
    // Option keys are compared case-sensitively for roman numerals; keep as given.
    return group;
  });
}

function answerPresent(answer: string[], haystack: string) {
  return answer.some((a) => {
    const n = normalize(a);
    return n.length > 0 && haystack.includes(n);
  });
}

function collapseSpelling(s: string) {
  return s.replace(/\b(?:[a-z]-){2,}[a-z]\b/g, (m) => m.replace(/-/g, ""));
}

/** Semantic validation shared by reading & listening. */
function checkGroups(
  groups: QuestionGroup[] | z.infer<typeof GroupS>[],
  from: number,
  to: number,
  source: { text: string; kind: "passage" | "transcript" },
  isLast: boolean,
): string[] {
  const p: string[] = [];
  const nums = groups.flatMap((g) => g.questions.map((q) => q.number));
  const expected = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  if (nums.join(",") !== expected.join(",")) {
    p.push(`Questions must be numbered consecutively ${from}-${to} exactly once each, in order. Got: ${nums.join(",")}`);
  }
  const hay = collapseSpelling(normalize(source.text));

  for (const g of groups) {
    const keys = new Set((g.options ?? []).map((o) => o.key));
    const label = `${g.type} group (Q${g.questions[0]?.number})`;
    switch (g.type) {
      case "tfng":
      case "ynng": {
        const set = g.type === "tfng" ? TFNG_SET : YNNG_SET;
        const ans = g.questions.map((q) => (q.answer[0] ?? "").toUpperCase());
        if (ans.some((a) => !set.has(a) && !["T", "F", "Y", "N", "NG"].includes(a)))
          p.push(`${label}: answers must be one of ${[...set].join(" / ")}`);
        if (g.questions.length >= 4 && new Set(ans).size < 3)
          p.push(`${label}: use a realistic mix of all three answers (${[...set].join(", ")})`);
        break;
      }
      case "mcq":
        for (const q of g.questions) {
          const ok = new Set((q.options ?? []).map((o) => o.key));
          if ((q.options ?? []).length < 3) p.push(`${label}: Q${q.number} needs options A-D (or A-C)`);
          else if (!ok.has(q.answer[0])) p.push(`${label}: Q${q.number} answer must be one of its option keys`);
        }
        break;
      case "mcq_multi": {
        if ((g.options ?? []).length < 5) p.push(`${label}: needs a shared list of at least 5 options (A-E)`);
        const ans = g.questions.map((q) => q.answer[0]);
        if (ans.some((a) => !keys.has(a))) p.push(`${label}: each answer must be a key from group options`);
        if (new Set(ans).size !== ans.length) p.push(`${label}: each question in the group must have a DIFFERENT correct letter`);
        break;
      }
      case "matching_headings":
      case "matching_information":
      case "matching_features":
      case "matching_sentence_endings":
      case "map_labelling": {
        const optKeys = g.type === "map_labelling" ? new Set((g.map?.markers ?? []).map((m) => m.label)) : keys;
        if (g.type === "map_labelling" && !(g.map?.markers?.length)) p.push(`${label}: map.markers are required`);
        if (g.type !== "map_labelling" && g.type !== "matching_information" && !g.options?.length)
          p.push(`${label}: options list is required`);
        if (g.type === "matching_information") {
          // answer is a paragraph letter
          for (const q of g.questions) if (!/^[A-Z]$/.test(q.answer[0] ?? "")) p.push(`${label}: Q${q.number} answer must be a paragraph letter`);
          break;
        }
        for (const q of g.questions) if (!optKeys.has(q.answer[0])) p.push(`${label}: Q${q.number} answer "${q.answer[0]}" is not an option key`);
        if (g.type === "matching_headings" && (g.options?.length ?? 0) <= g.questions.length)
          p.push(`${label}: list of headings must contain more headings than paragraphs (add distractors)`);
        if (g.type === "matching_sentence_endings" && (g.options?.length ?? 0) <= g.questions.length)
          p.push(`${label}: provide more endings than sentence beginnings`);
        break;
      }
      default: {
        // completion types
        const lim = g.maxWords ?? parseWordLimit(g.instructions).maxWords;
        const wordBank = (g.options?.length ?? 0) > 0;
        for (const q of g.questions) {
          if (!q.answer.length) p.push(`${label}: Q${q.number} has no answer`);
          const gap = `[[${q.number}]]`;
          const where =
            g.type === "sentence_completion"
              ? q.text ?? ""
              : g.type === "table_completion"
                ? JSON.stringify(g.table ?? {})
                : g.type === "short_answer"
                  ? gap
                  : g.content ?? "";
          if (g.type !== "short_answer" && !where.includes(gap))
            p.push(`${label}: the gap ${gap} must appear in ${g.type === "sentence_completion" ? "the question text" : g.type === "table_completion" ? "a table cell" : "the content"}`);
          if (g.type === "short_answer" && !q.text) p.push(`${label}: Q${q.number} needs question text`);
          if (wordBank) {
            if (!keys.has(q.answer[0])) p.push(`${label}: Q${q.number} answer must be a word-bank letter`);
            continue;
          }
          if (lim) {
            const words = (q.answer[0] ?? "").split(/\s+/).filter((w) => !/^[\d.,:/%]+$/.test(w)).length;
            if (words > lim) p.push(`${label}: Q${q.number} answer "${q.answer[0]}" exceeds the ${lim}-word limit`);
          }
          if (!isLast && !answerPresent(q.answer, hay)) {
            p.push(
              `${label}: Q${q.number} answer "${q.answer[0]}" does not appear word-for-word in the ${source.kind}. ` +
                `Completion answers must be taken exactly from the ${source.kind}.`,
            );
          }
        }
      }
    }
  }
  return p;
}

// ───────────────────────── shared prompt text ─────────────────────────
const GROUP_FORMAT = `
QUESTION GROUP JSON FORMAT (each item of "groups"):
{
  "type": "<question type>",
  "instructions": "<the exact IELTS rubric, e.g. 'Complete the notes below. Write NO MORE THAN TWO WORDS from the passage for each answer.'>",
  "maxWords": <integer, completion types only>,
  "allowNumber": <true if rubric says AND/OR A NUMBER>,
  "options": [{"key": "A", "text": "..."}],      // shared list when the type needs one (see rules)
  "optionsTitle": "List of Headings",               // title for the shared list, if any
  "contentTitle": "...",                            // title above notes / form / summary / flow-chart
  "content": "...",                                 // text with gaps written as [[n]] (n = question number)
  "table": {"headers": ["..."], "rows": [["...", "[[3]]"]]},   // table_completion only
  "questions": [
    {"number": 1, "text": "...", "options": [{"key":"A","text":"..."}], "answer": ["main answer", "acceptable variant"],
     "explanation": "1-2 sentences explaining why this is the answer (and why tempting distractors are wrong)",
     "evidence": "the exact sentence from the source that proves the answer"}
  ]
}

RULES PER TYPE
- tfng: question text = a statement. answer = ["TRUE"] / ["FALSE"] / ["NOT GIVEN"]. Use a realistic mix of all three. NOT GIVEN statements must be plausible but genuinely unaddressed.
- ynng: as tfng but about the WRITER'S views/claims; answers YES / NO / NOT GIVEN.
- mcq: text = question stem or sentence stem; per-question options A-D; answer = ["C"]. Distractors must be plausible (mentioned in the source but not correct).
- mcq_multi: group "options" A-E (choose TWO) or A-G (choose THREE). One question object per mark; every question in the group has the same text (the shared stem) and a DIFFERENT correct letter as its answer. Rubric: "Choose TWO letters, A–E."
- matching_headings: paragraphs must be labelled; group options = headings with roman-numeral keys i, ii, iii, iv ... (2-3 more headings than paragraphs asked). Each question text = "Paragraph B"; answer = ["iv"].
- matching_information: question text = a piece of information; answer = paragraph letter. Rubric must say "NB You may use any letter more than once." Do not supply options.
- matching_features: group options = people / researchers / places / dates with keys A, B, C... ; question text = statement; answer = letter. Rubric may say "NB You may use any letter more than once."
- matching_sentence_endings: question text = beginning of sentence; group options = endings A-G (more endings than questions); answer = letter.
- sentence_completion: question text is a sentence containing its gap, e.g. "The bridge was finally completed in [[5]]."
- summary_completion: "content" = a summary paragraph containing the gaps. Either (a) words from the source with maxWords, or (b) a word bank given in "options" (keys A-J, more words than gaps) in which case answers are letters.
- note_completion / form_completion: "content" uses one line per item; lines starting "# " are headings, lines starting "- " are bullets; gaps as [[n]]. Question objects need only number, answer, explanation, evidence.
- table_completion: "table" with [[n]] inside cells. Question objects need only number, answer, explanation, evidence.
- flow_chart_completion: "content" = one line per box/step (no bullets), each containing text and gaps as [[n]].
- short_answer: question text = a wh-question; answer = words from the source within the word limit.
- map_labelling (listening only): include "map": {"title": "...", "landmarks": [{"name": "Car park", "x": 5, "y": 5, "w": 20, "h": 12}, ...], "markers": [{"label": "A", "x": 60, "y": 20}, ...], "you": {"x": 50, "y": 66, "label": "Entrance"}, "paths": [{"points": [[50,70],[50,10]], "label": "Main path"}]} on a 100 (wide) x 70 (high) grid, north = top. 5-8 labelled landmarks + 7-9 lettered markers (more markers than questions). Question text = the place to locate (e.g. "Café"); answer = marker letter. The speaker's directions in the script MUST match the coordinates exactly (left/right/north/opposite/next to/between).

ANSWER KEY RULES
- Completion answers must be copied word-for-word from the source and respect the word limit (hyphenated words count as one word; numbers written as digits).
- In "answer" list acceptable variants: digits AND words for numbers ("15", "fifteen"), British AND American spellings, with/without optional words that keep the meaning (e.g. ["guided tour", "tour"] only if both are fully correct).
- Every question MUST be answerable from the source and have exactly one defensible answer. Paraphrase the source in questions — do not copy sentences verbatim into question stems (just like real IELTS).
`;

const READING_TOPICS = {
  1: [
    "the history of a familiar invention", "an animal species and its behaviour", "a natural phenomenon", "a regional food or crop and its history",
    "a famous engineering project", "a traditional craft and its revival", "the development of a sport", "a plant with unusual properties",
    "the history of a means of transport", "the discovery of a famous archaeological site", "the story of a rare bird or insect",
    "how a common material (glass, paper, rubber, steel) is made", "an explorer's expedition", "the origin of a musical instrument",
    "a medicinal discovery", "the history of a city's water supply", "a tradition of tea, coffee or spice trade", "volcanoes, earthquakes or tides",
    "the history of timekeeping or navigation", "a lost language or ancient writing system", "the domestication of an animal",
    "the history of a board game or toy", "a famous bridge, tunnel or canal", "how bees, ants or termites organise their colonies",
    "the history of photography or printing", "the history of salt and its trade", "how glaciers shape landscapes", "the life cycle of a river", "the development of the umbrella or raincoat", "the history of chocolate", "how lighthouses were built and run", "the origins of the postal service", "a rare tree and the efforts to save it", "the history of the bicycle", "how sponges, jellyfish or octopuses survive", "the story of an early aviator", "the history of public libraries", "the cultivation of rice or tea", "the history of the pencil or fountain pen", "the migration of eels or salmon", "the history of ice harvesting", "how deserts support life", "the history of soap and hygiene", "an ancient irrigation system", "the story of a famous shipwreck",
  ],
  2: [
    "urban planning and green spaces", "a business or workplace trend", "renewable energy technology", "the psychology of decision-making", "education research",
    "tourism and its effects", "language learning in children", "conservation of an ecosystem", "the economics of a commodity", "public health campaigns",
    "remote working and productivity", "the science of sleep", "food waste and supply chains", "ageing populations", "the rise of electric vehicles",
    "museums and the digital age", "migration of animals and climate change", "microplastics in the oceans", "the design of schools and classrooms",
    "supermarkets and consumer behaviour", "robotics in manufacturing", "the benefits of bilingualism", "urban wildlife", "the economics of sport",
    "the history and future of money", "the four-day working week", "noise pollution in cities", "the economics of fast fashion", "citizen science projects", "the value of play in childhood", "vertical farming", "the psychology of queuing", "rewilding projects", "the future of public libraries", "online learning and university education", "the economics of tourism in small islands", "advertising aimed at children", "water scarcity and agriculture", "the gig economy", "coastal erosion and defences", "the science of happiness", "night-time light pollution", "volunteering and wellbeing", "packaging and the circular economy", "traffic congestion charging",
  ],
  3: [
    "a scientific debate in neuroscience or cognition", "theories of human evolution or archaeology", "philosophy of science / how scientific knowledge progresses",
    "linguistics and the origins of language", "the sociology of technology", "art history and interpretation", "climate science and modelling uncertainty",
    "behavioural economics", "the history and theory of music perception", "the psychology of memory and eyewitness evidence", "animal intelligence and consciousness",
    "the ethics of artificial intelligence", "the history of an architectural movement", "theories of why civilisations collapse", "the nature of creativity",
    "placebo effects and medical research", "the economics of innovation and patents", "urbanisation and social networks", "how maps shape our view of the world",
    "the reliability of scientific replication", "the evolution of cooperation", "attention and the digital environment", "theories of motivation at work",
    "dark matter and the limits of observation", "translation and the limits of language", "the psychology of expertise", "theories of child language acquisition", "the history of the scientific method", "the extinction of megafauna", "decision fatigue and willpower", "the ethics of genetic engineering", "the origins of agriculture", "the measurement of intelligence", "the economics of happiness", "the role of chance in scientific discovery", "the debate about free will", "how societies remember the past", "the philosophy of museums and ownership of artefacts", "the limits of economic forecasting", "the evolution of music", "sleep, dreams and memory consolidation", "the psychology of risk perception", "how bilingualism shapes thought", "the science of aesthetics", "the history of the concept of time",
  ],
} as const;

const READING_PLANS_ACADEMIC: Record<number, Plan[]> = {
  1: [
    [{ type: "tfng", count: 7 }, { type: "note_completion", count: 6 }],
    [{ type: "table_completion", count: 5 }, { type: "tfng", count: 8 }],
    [{ type: "note_completion", count: 7 }, { type: "tfng", count: 6 }],
    [{ type: "tfng", count: 6 }, { type: "sentence_completion", count: 4 }, { type: "short_answer", count: 3 }],
    [{ type: "flow_chart_completion", count: 5 }, { type: "tfng", count: 8 }],
  ],
  2: [
    [{ type: "matching_headings", count: 6 }, { type: "mcq", count: 3 }, { type: "summary_completion", count: 4 }],
    [{ type: "matching_information", count: 4 }, { type: "matching_features", count: 5 }, { type: "sentence_completion", count: 4 }],
    [{ type: "matching_headings", count: 7 }, { type: "tfng", count: 4 }, { type: "mcq_multi", count: 2 }],
    [{ type: "matching_information", count: 5 }, { type: "summary_completion", count: 4 }, { type: "mcq_multi", count: 2 }, { type: "mcq_multi", count: 2 }],
  ],
  3: [
    [{ type: "mcq", count: 5 }, { type: "ynng", count: 5 }, { type: "matching_sentence_endings", count: 4 }],
    [{ type: "ynng", count: 6 }, { type: "summary_completion", count: 4 }, { type: "mcq", count: 4 }],
    [{ type: "matching_features", count: 5 }, { type: "ynng", count: 5 }, { type: "mcq", count: 4 }],
    [{ type: "mcq", count: 4 }, { type: "matching_sentence_endings", count: 5 }, { type: "ynng", count: 5 }],
  ],
};

const READING_PLANS_GENERAL: Record<number, Plan[]> = {
  1: [
    [{ type: "matching_information", count: 7 }, { type: "tfng", count: 7 }],
    [{ type: "tfng", count: 8 }, { type: "matching_information", count: 6 }],
  ],
  2: [
    [{ type: "note_completion", count: 7 }, { type: "sentence_completion", count: 6 }],
    [{ type: "matching_headings", count: 6 }, { type: "short_answer", count: 7 }],
  ],
  3: [
    [{ type: "matching_headings", count: 5 }, { type: "mcq", count: 4 }, { type: "summary_completion", count: 4 }],
    [{ type: "tfng", count: 6 }, { type: "sentence_completion", count: 4 }, { type: "mcq", count: 3 }],
  ],
};

function readingRange(module: Module, section: number): [number, number] {
  if (module === "general") return section === 1 ? [1, 14] : section === 2 ? [15, 27] : [28, 40];
  return section === 1 ? [1, 13] : section === 2 ? [14, 26] : [27, 40];
}

function planText(plan: Plan, from: number) {
  let n = from;
  return plan
    .map((p) => {
      const s = `Questions ${n}-${n + p.count - 1}: ${p.type} (${QTYPE_LABEL[p.type]}) — ${p.count} question${p.count > 1 ? "s" : ""}`;
      n += p.count;
      return s;
    })
    .join("\n");
}

function adjustPlan(plan: Plan, total: number): Plan {
  const sum = plan.reduce((a, b) => a + b.count, 0);
  if (sum === total) return plan;
  const out = plan.map((p) => ({ ...p }));
  const last = out.findLast((p) => p.type !== "mcq_multi") ?? out[out.length - 1];
  last.count += total - sum;
  return out;
}

// ───────────────────────── READING ─────────────────────────
export async function generateReadingSection(opts: {
  module: Module;
  section: number;
  from: number;
  to: number;
  plan: Plan;
  topic?: string;
  difficulty?: string;
  wordTarget?: string;
}): Promise<ReadingSection> {
  const { module, section, from, to, plan } = opts;
  const topic =
    opts.topic ??
    (module === "general" && section < 3
      ? section === 1
        ? pickFresh(["local community notices and adverts", "holiday accommodation options", "evening courses at a community college", "a guide to local museums", "public transport passes", "a gym or leisure-centre timetable and rules", "a hostel or campsite booking guide", "a neighbourhood newsletter", "a guide to renting a flat", "library services and membership", "a guide to a local farmers' market", "a swimming-pool timetable and prices", "information on recycling collections", "a guide to a city's festivals", "adverts for second-hand items", "a guide to choosing a mobile phone plan", "rules for a community sports field", "a guide to volunteering opportunities", "a guide to a local ferry service", "adult education class descriptions"])
        : pickFresh(["workplace health and safety rules", "applying for a job and the interview process", "staff training and development", "employee benefits at a company", "starting a small business", "a company's travel and expenses policy", "working shifts and holiday entitlement", "workplace conduct and customer service", "a guide to remote-working arrangements", "performance reviews and promotion", "a guide to workplace first aid", "company rules on using IT equipment", "advice on writing a CV", "a guide to working in a call centre", "fire safety procedures at work", "an employer's guide to flexible hours", "advice for new retail staff", "rules for using a staff car park", "a guide to apprenticeships", "information on employee pension schemes"])
      : pickFresh([...READING_TOPICS[section as 1 | 2 | 3]]));
  const needsLabels = plan.some((p) => p.type === "matching_headings" || p.type === "matching_information");
  const words = opts.wordTarget ?? (module === "general" && section < 3 ? "600-750" : section === 1 ? "750-850" : section === 2 ? "800-900" : "850-1000");

  const level =
    opts.difficulty ??
    (section === 1
      ? "Passage 1: the most accessible passage — descriptive/factual, still authentic academic register (approx. band 5-6.5 target)."
      : section === 2
        ? "Passage 2: medium difficulty — more complex argument and vocabulary (approx. band 6-7.5)."
        : "Passage 3: the hardest — dense, abstract argument, nuanced writer's views, advanced vocabulary (approx. band 7-9 discrimination).");

  const prompt = `You are a senior IELTS item writer producing an authentic ${module === "general" ? "General Training" : "Academic"} IELTS Reading ${
    module === "general" ? "Section" : "Passage"
  } ${section}. It must be indistinguishable from a real Cambridge IELTS test in style, length, difficulty and question design.

TOPIC: ${topic}
DIFFICULTY: ${level}${avoidText()}
PASSAGE LENGTH: ${words} words. ${
    module === "general" && section === 1
      ? "This section consists of 4-6 SHORT separate texts (e.g. adverts/notices), each as one labelled paragraph A, B, C..., each starting with its own short title in the text."
      : module === "general" && section === 2
        ? "This section consists of 2 workplace-related texts presented as paragraphs; give each paragraph a label if matching questions require it."
        : "Write it like a real published article (magazine/journal/book style) with a title and optional subtitle."
  }
${needsLabels ? "Label EVERY paragraph with a capital letter (A, B, C, ...); use 6-8 paragraphs." : "Paragraph labels are not needed (omit 'label')."}

QUESTIONS (${to - from + 1} in total, numbered ${from}-${to}):
${planText(plan, from)}

${GROUP_FORMAT}

Return ONLY JSON of this shape:
{"passage": {"title": "...", "subtitle": "...", "paragraphs": [{"label": "A", "text": "..."}]}, "groups": [ ...question groups in order... ]}`;

  const raw = await generateJson(prompt, ReadingSectionS, {
    purpose: `reading-s${section}`,
    temperature: 0.85,
    check: (v, last) => {
      const text = v.passage.paragraphs.map((p) => p.text).join("\n");
      const problems = checkGroups(v.groups, from, to, { text, kind: "passage" }, last);
      const wc = text.split(/\s+/).length;
      if (!last && wc < 450) problems.push(`Passage is too short (${wc} words). Required: ${words} words.`);
      if (needsLabels && v.passage.paragraphs.some((p) => !p.label)) problems.push("Every paragraph needs a label A, B, C...");
      return problems;
    },
  });
  return { number: section, passage: raw.passage, groups: normalizeGroups(raw.groups) };
}

export async function generateReadingTest(module: Module, topics?: string[]): Promise<ReadingContent> {
  const plans = module === "general" ? READING_PLANS_GENERAL : READING_PLANS_ACADEMIC;
  // Sequential keeps us under free-tier RPM limits and lets failover work per call.
  const sections: ReadingSection[] = [];
  for (const s of [1, 2, 3]) {
    const [from, to] = readingRange(module, s);
    const plan = adjustPlan(pick(plans[s]), to - from + 1);
    sections.push(await generateReadingSection({ module, section: s, from, to, plan, topic: topics?.[s - 1] }));
  }
  return { sections };
}

// ───────────────────────── LISTENING ─────────────────────────
const LISTENING_PLANS: Record<number, Plan[]> = {
  1: [
    [{ type: "form_completion", count: 10 }],
    [{ type: "note_completion", count: 10 }],
    [{ type: "table_completion", count: 6 }, { type: "note_completion", count: 4 }],
    [{ type: "form_completion", count: 6 }, { type: "mcq", count: 4 }],
  ],
  2: [
    [{ type: "mcq", count: 4 }, { type: "map_labelling", count: 6 }],
    [{ type: "mcq_multi", count: 2 }, { type: "mcq_multi", count: 2 }, { type: "matching_features", count: 6 }],
    [{ type: "mcq", count: 5 }, { type: "map_labelling", count: 5 }],
    [{ type: "note_completion", count: 6 }, { type: "mcq", count: 4 }],
  ],
  3: [
    [{ type: "mcq", count: 4 }, { type: "mcq_multi", count: 2 }, { type: "matching_features", count: 4 }],
    [{ type: "mcq_multi", count: 2 }, { type: "mcq_multi", count: 2 }, { type: "matching_features", count: 6 }],
    [{ type: "flow_chart_completion", count: 5 }, { type: "mcq", count: 5 }],
    [{ type: "mcq", count: 6 }, { type: "matching_features", count: 4 }],
  ],
  4: [
    [{ type: "note_completion", count: 10 }],
    [{ type: "note_completion", count: 10 }],
    [{ type: "mcq", count: 4 }, { type: "note_completion", count: 6 }],
  ],
};

const LISTENING_CONTEXTS: Record<number, string[]> = {
  1: [
    "a phone call to book a holiday rental", "enquiring about joining a sports club", "registering at a language school", "reporting lost property at a train station",
    "arranging a removal / moving company", "booking a venue for a birthday party", "a customer enquiry at a car hire company", "signing up for a volunteer programme",
    "booking a table and a set menu at a restaurant", "enquiring about evening classes at a college", "arranging a dental or doctor's appointment",
    "ordering a catered buffet for an office event", "joining a library and borrowing equipment", "booking a guided walking holiday", "renting a flat from an agency",
    "enquiring about a music lesson package", "organising a school trip with a coach company", "booking tickets for a theatre group", "enquiring about a city bike-sharing scheme", "booking a children's summer holiday camp", "registering at a health centre", "hiring equipment for a camping trip", "joining a community choir", "asking about a house-cleaning service", "booking a boat trip", "arranging insurance for a new flat", "enquiring about a cookery course", "reporting a problem with a rented flat to the landlord", "booking a hotel room for a business meeting", "ordering custom-made furniture", "applying for a part-time job at a café", "booking a pet-sitting service", "a market-research phone survey about shopping habits", "enquiring about a farm-stay holiday", "booking an airport transfer", "joining a hiking club", "renting a garden allotment", "registering for a charity fun run", "booking a package of driving lessons", "buying a second-hand car through an advert", "booking tickets for a music festival", "enquiring about a photography workshop",
  ],
  2: [
    "a guide introducing a nature reserve to visitors", "a radio talk about a local festival", "a manager's induction talk to new staff at a leisure centre",
    "a talk about changes to a city library", "a presentation about a community garden project", "a tour guide on a heritage railway",
    "a talk about a new shopping centre layout", "a radio announcement about a town marathon", "a guide at a historic house", "a briefing for volunteers at a food festival",
    "a talk about a new bus network", "a guide to a wildlife park", "a talk introducing a university sports centre", "a presenter describing a local museum's new exhibition", "a talk about volunteering at a hospital", "a radio report on road changes in a town centre", "a guide describing facilities at a new campsite", "an orientation talk at a summer school", "a safety talk at an outdoor adventure centre", "a radio programme about a long-distance cycling route", "a talk about a new recycling scheme for residents", "a guide at a botanical garden", "a talk about a city's free summer events", "a tour of a chocolate factory", "a talk about a charity's fundraising week", "a talk to parents about a children's sports programme", "a guide on a river cruise", "a talk about a hospital's new visiting arrangements", "a guide leading a town history walk", "a radio talk about a farmers' market", "an induction for new members of a gym", "a talk about a theatre's renovation", "a talk to residents about a new playground", "a guide describing an island day trip", "a hotel manager briefing new seasonal staff", "a talk about a local craft fair",
  ],
  3: [
    "two students discussing a research project with their tutor", "two students planning a presentation on marketing", "students comparing their findings on a field trip",
    "a student and tutor discussing feedback on an assignment", "two students discussing a case study about food waste", "two students choosing a topic for a psychology experiment",
    "a student and tutor discussing a dissertation proposal", "two students preparing a group project on renewable energy", "students discussing a documentary for a media course",
    "two students reviewing results of a biology experiment", "a student and lecturer discussing work-experience placements", "two students planning a survey on student housing", "two students discussing a history assignment on early railways", "students planning a poster presentation on ocean plastic", "a tutor and student discussing a reading list for an economics module", "two students evaluating sources for a sociology essay", "students reflecting on group work in an engineering project", "two students discussing a study on children's play", "a student and tutor discussing exam preparation", "two students comparing theories of animal communication", "two architecture students discussing a building visit", "two students planning an experiment on plant growth", "students discussing a business case study about a start-up", "two students preparing a seminar on the history of chocolate", "a tutor and student discussing a nursing placement", "students analysing questionnaire results on public libraries", "two students discussing a field report on coastal erosion", "two students discussing an article on the four-day working week", "students planning a short film for a media assignment", "two students discussing a report on urban bee-keeping",
  ],
  4: [
    "a lecture on the history of an everyday material", "a lecture about animal migration", "a lecture on sustainable architecture", "a lecture about the psychology of habits",
    "a lecture on ancient trade routes", "a lecture about ocean ecosystems", "a lecture on the origins of a language family", "a lecture about urban heat and city design",
    "a lecture on the history of cartography", "a lecture about sleep and memory", "a lecture on desert plants and adaptation", "a lecture about early photography",
    "a lecture on the economics of renewable energy", "a lecture about how bridges are engineered", "a lecture on the history of glass-making", "a lecture about coral reef restoration", "a lecture on colour psychology in marketing", "a lecture about how deserts form", "a lecture on the invention of the printing press", "a lecture about bird navigation", "a lecture on Roman road engineering", "a lecture about the science of taste", "a lecture on the history of the bicycle", "a lecture about tidal energy", "a lecture on the domestication of horses", "a lecture about early computing machines", "a lecture on mangrove forest ecology", "a lecture on noise pollution and wildlife", "a lecture about polar exploration", "a lecture on vertical farming", "a lecture about the evolution of alphabets", "a lecture on traditional boat building", "a lecture about volcanic soils and farming", "a lecture on the history of public parks", "a lecture about the biology of ageing", "a lecture on the history of salt",
  ],
};

const PART_DESC: Record<number, string> = {
  1: "Part 1: a conversation between TWO people in an everyday social context (e.g. one person asking for information). Must include spelled-out names (e.g. 'That's H-A-R-T-L-E-Y'), numbers, dates, prices, addresses, and at least two self-corrections/distractors (e.g. 'the 14th — no, sorry, the 15th'). Completion rubric typically: 'Write ONE WORD AND/OR A NUMBER for each answer.' Script about 600-750 words.",
  2: "Part 2: a MONOLOGUE by ONE speaker in an everyday social context (tour guide, radio presenter, manager briefing). Include distractors (options mentioned then rejected). Script about 700-800 words.",
  3: "Part 3: a conversation between TWO speakers (students and/or a tutor) in an educational/training context, exchanging opinions. Questions test attitudes, agreement, reasons. Heavy paraphrasing; speakers often consider an option then reject it. Script about 750-850 words.",
  4: "Part 4: an academic LECTURE by ONE speaker. Dense information, academic vocabulary; questions follow the order of the lecture. Rubric typically: 'Write ONE WORD ONLY for each answer.' Script about 800-900 words. Part 4 has NO break in the middle — use ONE segment covering all questions.",
};

export async function generateListeningPart(opts: {
  part: number;
  from: number;
  to: number;
  plan: Plan;
  context?: string;
  difficulty?: string;
}): Promise<ListeningPart> {
  const { part, from, to, plan } = opts;
  const context = opts.context ?? pickFresh(LISTENING_CONTEXTS[part]);
  const mono = part === 2 || part === 4;
  const accents = shuffle(["British", "British", "Australian", "American", "Canadian", "New Zealand", "Irish"]);
  const segInstr =
    part === 4 || to - from < 6
      ? `Use exactly ONE segment: {"from": ${from}, "to": ${to}, "lines": [...]}.`
      : `Use exactly TWO segments: the first covers Questions ${from}-k and the second covers k+1-${to} (choose k at a natural break, e.g. between question groups). Real IELTS pauses between them so candidates can read the next questions.`;

  const prompt = `You are a senior IELTS item writer producing an authentic IELTS Listening ${PART_DESC[part]}
Context: ${context}.${avoidText()}
${opts.difficulty ? `Difficulty: ${opts.difficulty}` : "Difficulty: authentic exam level, progressing from easier early questions to harder later ones."}

SPEAKERS: ${mono ? "exactly ONE speaker" : "exactly TWO speakers"}; give each a realistic first+last name, gender and accent. Suggested accents: ${accents.slice(0, 2).join(", ")}.
SCRIPT: written as natural spoken English (contractions, fillers like "well", "right", "let me see", repairs), NOT written prose. Answers occur in the SAME ORDER as the question numbers. Each answer is heard once, clearly, and is never given away before its question. Do NOT include narrator lines ("You will hear...") — they are added automatically.
${segInstr}

QUESTIONS (${to - from + 1} in total, numbered ${from}-${to}):
${planText(plan, from)}

${GROUP_FORMAT}

Return ONLY JSON:
{"context": "<one sentence the narrator reads, e.g. 'a conversation between a woman and a receptionist at a sports centre'>",
 "speakers": [{"id": "s1", "name": "...", "gender": "female|male", "accent": "...", "role": "..."}],
 "segments": [{"from": ${from}, "to": ..., "lines": [{"speaker": "s1", "text": "..."}]}],
 "groups": [...]}`;

  const raw = await generateJson(prompt, ListeningPartS, {
    purpose: `listening-p${part}`,
    temperature: 0.85,
    check: (v, last) => {
      const text = v.segments.flatMap((s) => s.lines.map((l) => l.text)).join("\n");
      const problems = checkGroups(v.groups, from, to, { text, kind: "transcript" }, last);
      const ids = new Set(v.speakers.map((s) => s.id));
      if (v.segments.some((s) => s.lines.some((l) => !ids.has(l.speaker)))) problems.push("Every line.speaker must be a speaker id");
      if (mono && v.speakers.length !== 1) problems.push("This part must have exactly one speaker");
      if (!mono && v.speakers.length !== 2) problems.push("This part must have exactly two speakers");
      if (v.segments[0]?.from !== from || v.segments[v.segments.length - 1]?.to !== to) problems.push(`Segments must cover ${from}-${to}`);
      const wc = text.split(/\s+/).length;
      if (!last && wc < 450) problems.push(`Script too short (${wc} words). Make it a full-length IELTS recording.`);
      return problems;
    },
  });
  return {
    number: part,
    context: raw.context,
    speakers: raw.speakers,
    segments: raw.segments,
    groups: normalizeGroups(raw.groups),
  };
}

export async function generateListeningTest(): Promise<ListeningContent> {
  const parts: ListeningPart[] = [];
  for (const p of [1, 2, 3, 4]) {
    const from = (p - 1) * 10 + 1;
    parts.push(await generateListeningPart({ part: p, from, to: from + 9, plan: adjustPlan(pick(LISTENING_PLANS[p]), 10) }));
  }
  return { parts };
}

// ───────────────────────── WRITING ─────────────────────────
const T1_ACADEMIC = [
  "line graph (2-4 lines over 6-10 time points)",
  "bar chart (grouped bars comparing 3-5 categories across 2-4 groups)",
  "pie charts (two pie charts comparing two years)",
  "table (4-6 rows x 3-5 columns of figures)",
  "process diagram (6-9 stages of a natural or manufacturing process)",
  "maps (two maps showing changes to a place between two years)",
  "mixed charts (a bar chart AND a pie chart that relate to each other)",
];
const T2_TYPES = [
  "opinion essay (To what extent do you agree or disagree?)",
  "discussion essay (Discuss both views and give your own opinion.)",
  "advantages and disadvantages essay (Do the advantages outweigh the disadvantages?)",
  "problem and solution essay (What are the causes/problems and what solutions can you suggest?)",
  "two-part question essay (two direct questions)",
];
const T2_THEMES = ["education", "technology", "environment", "work and careers", "health", "cities and urbanisation", "crime and justice", "media and advertising", "globalisation and culture", "family and society", "government spending", "tourism", "science and research", "transport",
  "children and parenting", "the arts and creativity", "sport and fitness", "food and diet", "language and communication", "ageing and the elderly", "energy and resources", "social media",
  "consumerism and shopping", "animal rights and zoos", "universities and funding", "housing and homelessness", "volunteering and charity", "museums and heritage", "artificial intelligence and automation",
  "money, wealth and inequality", "leisure time and hobbies", "migration and international students", "news and information", "public transport versus cars", "space exploration", "fashion and appearance", "online shopping and local businesses", "working from home", "fast food and obesity", "learning foreign languages", "tradition versus modernity", "celebrities and role models", "water and natural resources", "gap years and travel", "competition versus cooperation", "gender and careers", "plastic and waste", "road safety", "rural versus city life", "personal privacy and surveillance"];

export async function generateWriting(module: Module, tasks: (1 | 2)[] = [1, 2], hint?: string): Promise<WritingContent> {
  const t1 = module === "academic" ? pickFresh(T1_ACADEMIC) : pickFresh(["formal letter (complaint or request)", "semi-formal letter (to a neighbour, landlord or manager)", "informal letter (to a friend)"]);
  const t2 = pickFresh(T2_TYPES);
  const theme = pickFresh(T2_THEMES);
  const prompt = `You are a senior IELTS item writer. Create an authentic IELTS ${module === "general" ? "General Training" : "Academic"} Writing test${
    tasks.length === 1 ? ` containing ONLY Task ${tasks[0]}` : " (Task 1 and Task 2)"
  }, exactly like a real Cambridge IELTS paper.
${hint ? `Focus requested by the student: ${hint}\n` : ""}${avoidText()}
${tasks.includes(1) ? `TASK 1 (${t1}): ${
    module === "academic"
      ? `prompt text in the official format: "The <chart> below shows ... Summarise the information by selecting and reporting the main features, and make comparisons where relevant." Provide the visual as structured data in "visuals" so it can be drawn:
  - bar/line: {"type":"bar"|"line","title","xLabel","yLabel","unit","categories":[x-axis labels],"series":[{"name","values":[one number per category]}]}
  - pie: {"type":"pie","title","unit":"%","slices":[{"label","value"}]} (values sum to 100) — use two pie visuals for two years
  - table: {"type":"table","title","table":{"headers":[...],"rows":[[...]]}}
  - process: {"type":"process","title","steps":["stage 1 description", ...]}
  - map: {"type":"map","title":"<place> in <year>","map":{"landmarks":[{"name","x","y","w","h"}]}} on a 100x70 grid, north at top; two map visuals (before/after) with clear, describable changes.
  Data must be realistic, internally consistent and show clear trends, a clear overview and notable comparisons.`
      : `a letter situation in the official format ("You ... Write a letter to ... In your letter: • ... • ... • ... Write at least 150 words. You do NOT need to write any addresses. Begin your letter as follows: Dear ...,"). No visuals.`
  } minWords 150, minutes 20.` : ""}
${tasks.includes(2) ? `TASK 2 (${t2}) on the theme "${theme}": official format ("Write about the following topic: <statement> <question> Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words."). Real-exam difficulty and phrasing. minWords 250, minutes 40.` : ""}

Return ONLY JSON: {"tasks": [{"number": 1, "taskType": "Line graph", "prompt": "...", "minWords": 150, "minutes": 20, "visuals": [...]}, {"number": 2, "taskType": "Opinion essay", "prompt": "...", "minWords": 250, "minutes": 40}]}`;

  const out = await generateJson(prompt, WritingS, {
    purpose: "writing-gen",
    temperature: 0.9,
    check: (v) => {
      const p: string[] = [];
      if (v.tasks.length !== tasks.length) p.push(`Return exactly ${tasks.length} task(s)`);
      for (const t of v.tasks) {
        if (t.number === 1 && module === "academic" && !t.visuals?.length) p.push("Academic Task 1 needs visuals");
        for (const vis of t.visuals ?? []) {
          if ((vis.type === "bar" || vis.type === "line") && (!vis.categories?.length || !vis.series?.length || vis.series.some((s) => s.values.length !== vis.categories!.length)))
            p.push(`${vis.type} visual: every series needs one value per category`);
          if (vis.type === "pie" && !vis.slices?.length) p.push("pie visual needs slices");
          if (vis.type === "table" && !vis.table) p.push("table visual needs table");
          if (vis.type === "process" && !vis.steps?.length) p.push("process visual needs steps");
          if (vis.type === "map" && !vis.map?.landmarks?.length) p.push("map visual needs landmarks");
        }
      }
      return p;
    },
  });
  return { tasks: out.tasks.map((t) => ({ ...t, number: t.number as 1 | 2 })) };
}

// ───────────────────────── SPEAKING ─────────────────────────
export async function generateSpeaking(parts: (1 | 2 | 3)[] = [1, 2, 3], hint?: string): Promise<SpeakingContent> {
  const theme = pickFresh([
    "a person you admire", "a place you visited", "an object you value", "a skill you learned", "an event you enjoyed", "a time you helped someone",
    "a book or film", "a piece of technology", "a journey", "a decision you made", "a local business", "a hobby", "a celebration", "advice you received",
    "a teacher who influenced you", "a time you were very busy", "a building you like", "a piece of clothing", "a family member you are close to", "a historical place",
    "a time you waited for something", "a website or app you use often", "a gift you gave or received", "a sport or activity you tried", "a time you made a mistake",
    "a natural place you enjoyed", "a meal you remember", "a friend from childhood", "a law or rule you think is useful", "a time you learned something online",
    "a piece of music you like", "a public event you attended", "a person who is good at their job", "a time you lost something", "an old photograph",
    "a challenge you overcame", "a city you would like to visit", "a time you were in a hurry", "a game you played as a child", "a story you remember", "a time you received good news", "an interesting neighbour", "a place where you can relax", "a time you changed your mind", "a piece of furniture you like", "a time you used a map", "a person who taught you something", "a foreign country you would like to work in", "a goal you hope to achieve", "a time you were surprised", "a toy you liked as a child", "a quiet place you go to", "a time you borrowed something", "an interesting conversation you had", "a park or garden you enjoy", "a time you tried a new food", "a festival in your country", "an outdoor activity you did", "a crowded place you went to", "a time you helped protect the environment", "a habit you would like to change", "a talented person you know", "an advertisement you remember", "a long walk you took", "a time you were late", "a song that is special to you", "a wild animal you saw", "a piece of good news you heard on TV", "a family business you know", "a time you taught someone something", "a building you would like to visit", "a time you had to be patient", "a vehicle you would like to own", "a team you were part of", "a time you enjoyed being alone", "a new law you would like to see", "an interesting old person you met", "a time you saved money for something", "a dream job", "a skill that took you a long time to learn",
  ]);
  const P1_POOL = [
    "Weather", "Music", "Shopping", "Sleep", "Birthdays", "Transport", "Friends", "Food and cooking", "Reading", "Sport", "Technology", "Social media", "Mornings", "Holidays",
    "Clothes", "Photographs", "Neighbours", "Public holidays", "Gifts", "Cooking", "TV and films", "Handwriting", "Colours", "Flowers and plants", "Cinemas", "Museums",
    "Swimming", "Daily routine", "Time management", "Maps and directions", "Pets", "Parks", "Teachers", "Computers", "Noise", "Newspapers and news", "Markets", "Cycling",
    "Coffee and tea", "Dancing", "Evenings", "Hair", "Jewellery", "Letters and emails", "Libraries", "Restaurants", "Rain", "Seasons", "Sunshine", "Concentration", "Boredom", "Walking", "Sky and stars", "Art", "History", "Bags", "Mirrors", "Patience", "Hats", "Chocolate", "Running", "Napping", "Robots", "Science", "Languages", "Puzzles", "Advertisements", "Fruit", "Rivers and lakes", "Bicycles", "Laughing", "Singing", "Spending time alone", "Emails", "Mobile phones", "Celebrities", "Tidiness", "Water sports", "Wild animals",
  ];
  const p1a = pickFresh(P1_POOL);
  const p1b = pickFresh(P1_POOL);
  const prompt = `You are an experienced IELTS Speaking examiner. Create an authentic IELTS Speaking test using the official examiner frame style${
    parts.length < 3 ? ` (ONLY Part${parts.length > 1 ? "s" : ""} ${parts.join(", ")})` : ""
  }.
${hint ? `Student focus: ${hint}\n` : ""}${avoidText()}
${parts.includes(1) ? `Part 1 (4-5 minutes): 3 topics. The FIRST topic is always "Work or studies" OR "Your home/accommodation" OR "Your hometown". The other two topics are EXACTLY: "${p1a}" and "${p1b}" (use these as the topic names). 4 questions per topic, short and personal, exactly like real Part 1 frames.` : ""}
${parts.includes(2) ? `Part 2 (cue card) about ${theme}: "topic" = "Describe ...", 3-4 "bullets" beginning "You should say:" items (e.g. "who this person is"), and "finalPrompt" beginning "and explain ...". Plus 1-2 short "roundingOff" questions the examiner asks after the talk.` : ""}
${parts.includes(3) ? `Part 3 (4-5 minutes): "theme" linked thematically to the Part 2 topic; 6 abstract discussion questions moving from general to more complex (compare, speculate, evaluate, society-level).` : ""}

Return ONLY JSON: {${[
    parts.includes(1) ? `"part1": {"topics": [{"topic": "...", "questions": ["..."]}]}` : "",
    parts.includes(2) ? `"part2": {"topic": "Describe ...", "bullets": ["..."], "finalPrompt": "and explain ...", "roundingOff": ["..."]}` : "",
    parts.includes(3) ? `"part3": {"theme": "...", "questions": ["..."]}` : "",
  ]
    .filter(Boolean)
    .join(", ")}}`;
  return generateJson(prompt, SpeakingS, { purpose: "speaking-gen", temperature: 0.95 });
}

// ───────────────────────── Records ─────────────────────────
function rec(
  skill: TestRecord["skill"],
  module: Module,
  title: string,
  content: TestRecord["content"],
  purpose: "mock" | "practice",
  extra: Partial<TestRecord> = {},
): TestRecord {
  return {
    id: newId(skill.slice(0, 3)),
    skill,
    module,
    title,
    source: "ai",
    purpose,
    createdAt: new Date().toISOString(),
    content,
    ...extra,
  };
}

async function createMockTestInner(skill: TestRecord["skill"], module: Module): Promise<TestRecord> {
  const stamp = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  switch (skill) {
    case "reading": {
      const c = await generateReadingTest(module);
      return rec("reading", module, `Reading · ${c.sections.map((s) => s.passage.title).join(" / ")}`.slice(0, 120), c, "mock", { topic: c.sections[0].passage.title });
    }
    case "listening": {
      const c = await generateListeningTest();
      return rec("listening", module, `Listening · ${c.parts[0].context}`.slice(0, 100), c, "mock");
    }
    case "writing": {
      const c = await generateWriting(module);
      return rec("writing", module, `Writing · ${c.tasks.map((t) => t.taskType).join(" + ")} (${stamp})`, c, "mock");
    }
    case "speaking": {
      const c = await generateSpeaking();
      return rec("speaking", module, `Speaking · ${c.part2?.topic ?? "Full test"}`.slice(0, 100), c, "mock");
    }
  }
}

/** Short targeted drills for the Practice area. */
async function createPracticeInner(opts: {
  skill: TestRecord["skill"];
  module: Module;
  focus: string; // question type / task / part
  difficulty?: string; // e.g. "band 6"
  topic?: string;
}): Promise<TestRecord> {
  const { skill, module, focus } = opts;
  const diff = opts.difficulty ? `Target difficulty around IELTS ${opts.difficulty}.` : undefined;
  if (skill === "reading") {
    const type = focus as QType;
    const count = type === "mcq_multi" ? 4 : type === "matching_headings" ? 6 : 7;
    const plan: Plan = type === "mcq_multi" ? [{ type, count: 2 }, { type, count: 2 }] : [{ type, count }];
    const sec = await generateReadingSection({
      module,
      section: 2,
      from: 1,
      to: count,
      plan,
      topic: opts.topic,
      difficulty: diff,
      wordTarget: "450-600",
    });
    return rec("reading", module, `${QTYPE_LABEL[type]} drill · ${sec.passage.title}`, { sections: [sec] }, "practice", { focus, difficulty: opts.difficulty });
  }
  if (skill === "listening") {
    const type = focus as QType;
    const part = ["form_completion", "table_completion"].includes(type) ? 1 : type === "map_labelling" ? 2 : ["mcq_multi", "matching_features", "flow_chart_completion"].includes(type) ? 3 : type === "note_completion" ? 4 : 2;
    const plan: Plan = type === "mcq_multi" ? [{ type, count: 2 }, { type, count: 2 }, { type, count: 2 }] : [{ type, count: type === "map_labelling" ? 6 : 8 }];
    const total = plan.reduce((a, b) => a + b.count, 0);
    const p = await generateListeningPart({ part, from: 1, to: total, plan, difficulty: diff });
    return rec("listening", module, `${QTYPE_LABEL[type]} drill · ${p.context}`.slice(0, 110), { parts: [p] }, "practice", { focus, difficulty: opts.difficulty });
  }
  if (skill === "writing") {
    const task = focus === "task1" ? 1 : 2;
    const c = await generateWriting(module, [task], opts.topic);
    return rec("writing", module, `Writing Task ${task} · ${c.tasks[0].taskType}`, c, "practice", { focus });
  }
  const part = (Number(focus.replace(/\D/g, "")) || 2) as 1 | 2 | 3;
  const parts: (1 | 2 | 3)[] = part === 3 ? [2, 3] : [part];
  const c = await generateSpeaking(parts, opts.topic);
  if (part === 3) delete c.part2; // part 3 drill needs the theme only
  return rec("speaking", module, `Speaking Part ${part} · ${c.part2?.topic ?? c.part3?.theme ?? c.part1?.topics[0]?.topic ?? ""}`.slice(0, 100), c, "practice", { focus });
}

export async function createMockTest(skill: TestRecord["skill"], module: Module): Promise<TestRecord> {
  const { value, seeds } = await withFreshness(skill, () => createMockTestInner(skill, module));
  return { ...value, seeds };
}

export async function createPractice(opts: Parameters<typeof createPracticeInner>[0]): Promise<TestRecord> {
  const { value, seeds } = await withFreshness(opts.skill, () => createPracticeInner(opts));
  return { ...value, seeds };
}
