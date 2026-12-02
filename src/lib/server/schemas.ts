import "server-only";
import { z } from "zod";

export function stripNulls(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(stripNulls);
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v)) if (val !== null) out[k] = stripNulls(val);
    return out;
  }
  return v;
}

const str = z.string().min(1);
const num = z.coerce.number();

export const OptionS = z.object({ key: z.coerce.string().min(1), text: str });

export const QuestionS = z.object({
  number: z.coerce.number().int(),
  text: z.string().optional(),
  options: z.array(OptionS).optional(),
  answer: z
    .union([z.coerce.string(), z.array(z.coerce.string())])
    .transform((a) => (Array.isArray(a) ? a : [a]).map((s) => s.trim()).filter(Boolean)),
  explanation: z.string().optional(),
  evidence: z.string().optional(),
});

export const QTypeS = z.enum([
  "mcq",
  "mcq_multi",
  "tfng",
  "ynng",
  "matching_headings",
  "matching_information",
  "matching_features",
  "matching_sentence_endings",
  "sentence_completion",
  "summary_completion",
  "note_completion",
  "table_completion",
  "flow_chart_completion",
  "form_completion",
  "short_answer",
  "map_labelling",
]);

export const MapS = z.object({
  title: z.string().optional(),
  landmarks: z.array(z.object({ name: str, x: num, y: num, w: num, h: num })),
  markers: z.array(z.object({ label: z.coerce.string(), x: num, y: num })).optional(),
  you: z.object({ x: num, y: num, label: str }).optional(),
  paths: z.array(z.object({ points: z.array(z.tuple([num, num])), label: z.string().optional() })).optional(),
});

export const GroupS = z.object({
  id: z.string().optional(),
  type: QTypeS,
  instructions: str,
  maxWords: z.coerce.number().int().optional(),
  allowNumber: z.boolean().optional(),
  options: z.array(OptionS).optional(),
  optionsTitle: z.string().optional(),
  content: z.string().optional(),
  contentTitle: z.string().optional(),
  table: z.object({ headers: z.array(z.coerce.string()), rows: z.array(z.array(z.coerce.string())) }).optional(),
  map: MapS.optional(),
  questions: z.array(QuestionS).min(1),
});

export const PassageS = z.object({
  title: str,
  subtitle: z.string().optional(),
  paragraphs: z.array(z.object({ label: z.string().optional(), text: str })).min(1),
});

export const ReadingSectionS = z.object({
  passage: PassageS,
  groups: z.array(GroupS).min(1),
});

export const SpeakerS = z.object({
  id: str,
  name: str,
  gender: z.enum(["male", "female"]),
  accent: str,
  role: z.string().optional(),
});

export const ListeningPartS = z.object({
  context: str,
  speakers: z.array(SpeakerS).min(1).max(2),
  segments: z
    .array(
      z.object({
        from: z.coerce.number().int(),
        to: z.coerce.number().int(),
        lines: z.array(z.object({ speaker: str, text: str })).min(1),
      }),
    )
    .min(1),
  groups: z.array(GroupS).min(1),
});

export const ChartS = z.object({
  type: z.enum(["bar", "line", "pie", "table", "process", "map"]),
  title: str,
  xLabel: z.string().optional(),
  yLabel: z.string().optional(),
  unit: z.string().optional(),
  categories: z.array(z.coerce.string()).optional(),
  series: z.array(z.object({ name: str, values: z.array(num) })).optional(),
  slices: z.array(z.object({ label: str, value: num })).optional(),
  table: z.object({ headers: z.array(z.coerce.string()), rows: z.array(z.array(z.coerce.string())) }).optional(),
  steps: z.array(str).optional(),
  map: MapS.optional(),
});

export const WritingTaskS = z.object({
  number: z.coerce.number().int().min(1).max(2),
  taskType: str,
  prompt: str,
  minWords: z.coerce.number().int(),
  minutes: z.coerce.number().int(),
  visuals: z.array(ChartS).optional(),
});

export const WritingS = z.object({ tasks: z.array(WritingTaskS).min(1).max(2) });

export const SpeakingS = z.object({
  part1: z.object({ topics: z.array(z.object({ topic: str, questions: z.array(str).min(2) })).min(1) }).optional(),
  part2: z
    .object({ topic: str, bullets: z.array(str).min(3), finalPrompt: str, roundingOff: z.array(str) })
    .optional(),
  part3: z.object({ theme: str, questions: z.array(str).min(3) }).optional(),
});

const Crit = z.object({ band: num, comment: z.string() });
const Err = z.object({
  original: z.string(),
  correction: z.string(),
  explanation: z.string(),
  category: z.string().default("grammar"),
});

export const WritingAssessS = z.object({
  criteria: z.object({
    taskResponse: Crit,
    coherenceCohesion: Crit,
    lexicalResource: Crit,
    grammaticalRange: Crit,
  }),
  examinerComment: z.string(),
  strengths: z.array(z.string()).default([]),
  improvements: z.array(z.string()).default([]),
  errors: z.array(Err).default([]),
  vocabularyUpgrades: z.array(z.object({ original: z.string(), better: z.string() })).default([]),
  improvedVersion: z.string().default(""),
});

export const SpeakingTranscribeS = z.object({
  answers: z.array(
    z.object({
      index: z.coerce.number().int(),
      transcript: z.string(),
      observations: z.string().default(""),
    }),
  ),
  pronunciation: z.string().default(""),
  fluency: z.string().default(""),
});

export const SpeakingAssessS = z.object({
  criteria: z.object({
    fluencyCoherence: Crit,
    lexicalResource: Crit,
    grammaticalRange: Crit,
    pronunciation: Crit,
  }),
  examinerComment: z.string(),
  strengths: z.array(z.string()).default([]),
  improvements: z.array(z.string()).default([]),
  errors: z.array(Err).default([]),
  pronunciationNotes: z.array(z.string()).default([]),
  modelAnswers: z.array(z.object({ question: z.string(), answer: z.string() })).default([]),
});

export const PlanS = z.object({
  summary: str,
  predictedBand: z.union([num, z.null()]).optional(),
  focusAreas: z.array(
    z.object({
      title: str,
      skill: z.enum(["listening", "reading", "writing", "speaking", "general"]).catch("general"),
      why: z.string(),
      actions: z.array(z.string()),
    }),
  ),
  weeklyPlan: z.array(
    z.object({
      day: str,
      tasks: z.array(
        z.object({
          title: str,
          skill: z.enum(["listening", "reading", "writing", "speaking", "general"]).catch("general"),
          minutes: num,
          link: z.string().optional(),
        }),
      ),
    }),
  ),
  tips: z.array(z.string()).default([]),
});
