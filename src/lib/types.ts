// ───────────────────────── Core domain types ─────────────────────────

export type Module = "academic" | "general";
export type Skill = "listening" | "reading" | "writing" | "speaking";

export const SKILLS: Skill[] = ["listening", "reading", "writing", "speaking"];

/** Every objective question type that appears in real IELTS Listening & Reading. */
export type QType =
  | "mcq" // multiple choice, one answer
  | "mcq_multi" // choose TWO/THREE letters
  | "tfng" // TRUE / FALSE / NOT GIVEN (facts)
  | "ynng" // YES / NO / NOT GIVEN (writer's views)
  | "matching_headings"
  | "matching_information"
  | "matching_features"
  | "matching_sentence_endings"
  | "sentence_completion"
  | "summary_completion"
  | "note_completion"
  | "table_completion"
  | "flow_chart_completion"
  | "form_completion"
  | "short_answer"
  | "map_labelling";

export const QTYPE_LABEL: Record<QType, string> = {
  mcq: "Multiple choice",
  mcq_multi: "Multiple choice (multiple answers)",
  tfng: "True / False / Not Given",
  ynng: "Yes / No / Not Given",
  matching_headings: "Matching headings",
  matching_information: "Matching information",
  matching_features: "Matching features",
  matching_sentence_endings: "Matching sentence endings",
  sentence_completion: "Sentence completion",
  summary_completion: "Summary completion",
  note_completion: "Note completion",
  table_completion: "Table completion",
  flow_chart_completion: "Flow-chart completion",
  form_completion: "Form completion",
  short_answer: "Short-answer questions",
  map_labelling: "Map / plan labelling",
};

export const READING_QTYPES: QType[] = [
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
  "short_answer",
];

export const LISTENING_QTYPES: QType[] = [
  "form_completion",
  "note_completion",
  "table_completion",
  "sentence_completion",
  "summary_completion",
  "flow_chart_completion",
  "mcq",
  "mcq_multi",
  "matching_features",
  "map_labelling",
  "short_answer",
];

export const COMPLETION_TYPES: QType[] = [
  "sentence_completion",
  "summary_completion",
  "note_completion",
  "table_completion",
  "flow_chart_completion",
  "form_completion",
  "short_answer",
];

export interface Option {
  key: string;
  text: string;
}

export interface Question {
  number: number;
  /** Prompt text. Completion items may embed their gap as [[n]]. */
  text?: string;
  /** Per-question options (mcq). */
  options?: Option[];
  /** Acceptable answers (any one is correct). For option types: the key. */
  answer: string[];
  explanation?: string;
  /** Quote from the passage / transcript that proves the answer. */
  evidence?: string;
}

export interface MapSpec {
  title?: string;
  /** Named areas drawn as rectangles; coordinates on a 0-100 grid. */
  landmarks: { name: string; x: number; y: number; w: number; h: number }[];
  /** Lettered markers students choose from (A, B, C...). */
  markers?: { label: string; x: number; y: number }[];
  /** Optional "You are here" / entrance marker. */
  you?: { x: number; y: number; label: string };
  /** Optional roads / paths. */
  paths?: { points: [number, number][]; label?: string }[];
}

export interface QuestionGroup {
  id: string;
  type: QType;
  /** Instructions exactly as shown in the exam, e.g. "Write NO MORE THAN TWO WORDS..." */
  instructions: string;
  /** Word limit for completion answers. */
  maxWords?: number;
  /** Whether a number is also allowed (e.g. "AND/OR A NUMBER"). */
  allowNumber?: boolean;
  /** Shared options: headings, features, endings, word banks, multi-select lists. */
  options?: Option[];
  optionsTitle?: string;
  /** Template text containing [[n]] gaps (notes, summary, form, flow-chart). */
  content?: string;
  /** Title shown above content / table. */
  contentTitle?: string;
  table?: { headers: string[]; rows: string[][] };
  map?: MapSpec;
  questions: Question[];
}

// ─── Reading ───
export interface Passage {
  title: string;
  subtitle?: string;
  paragraphs: { label?: string; text: string }[];
}

export interface ReadingSection {
  number: number;
  passage: Passage;
  groups: QuestionGroup[];
}

export interface ReadingContent {
  sections: ReadingSection[];
}

// ─── Listening ───
export interface Speaker {
  id: string;
  name: string;
  gender: "male" | "female";
  accent: string; // British, Australian, American, Canadian, New Zealand, Irish...
  role?: string;
}

export interface ListeningLine {
  speaker: string; // Speaker.id
  text: string;
}

export interface ListeningSegment {
  /** Question numbers covered by this stretch of audio. */
  from: number;
  to: number;
  lines: ListeningLine[];
}

export interface ListeningPart {
  number: number;
  /** "You will hear a conversation between..." */
  context: string;
  speakers: Speaker[];
  segments: ListeningSegment[];
  groups: QuestionGroup[];
}

export interface ListeningContent {
  parts: ListeningPart[];
}

// ─── Writing ───
export interface ChartSpec {
  type: "bar" | "line" | "pie" | "table" | "process" | "map";
  title: string;
  xLabel?: string;
  yLabel?: string;
  unit?: string;
  categories?: string[];
  series?: { name: string; values: number[] }[];
  slices?: { label: string; value: number }[];
  table?: { headers: string[]; rows: string[][] };
  steps?: string[];
  map?: MapSpec;
}

export interface WritingTask {
  number: 1 | 2;
  /** e.g. "Line graph", "Process diagram", "Formal letter", "Opinion essay" */
  taskType: string;
  prompt: string;
  minWords: number;
  minutes: number;
  visuals?: ChartSpec[];
}

export interface WritingContent {
  tasks: WritingTask[];
}

// ─── Speaking ───
export interface SpeakingContent {
  part1?: { topics: { topic: string; questions: string[] }[] };
  part2?: {
    topic: string;
    bullets: string[];
    finalPrompt: string;
    roundingOff: string[];
  };
  part3?: { theme: string; questions: string[] };
}

export type TestContent = ReadingContent | ListeningContent | WritingContent | SpeakingContent;

export interface TestRecord<T extends TestContent = TestContent> {
  id: string;
  skill: Skill;
  module: Module;
  title: string;
  source: "seed" | "ai";
  purpose: "mock" | "practice";
  /** For practice drills: the focus question type / part. */
  focus?: string;
  difficulty?: string;
  topic?: string;
  /** Topic-pool entries used to generate this test (so later tests can avoid repeating them). */
  seeds?: string[];
  createdAt: string;
  content: T;
}

// ─── Attempts & results ───
export interface ItemResult {
  number: number;
  type: QType;
  part: number;
  correct: boolean;
  given: string;
  expected: string[];
  explanation?: string;
  evidence?: string;
}

export interface CriterionScore {
  band: number;
  comment: string;
}

export interface LanguageError {
  original: string;
  correction: string;
  explanation: string;
  category: string; // grammar, vocabulary, spelling, punctuation, coherence, pronunciation...
}

export interface WritingTaskAssessment {
  taskNumber: number;
  wordCount: number;
  band: number;
  criteria: {
    taskResponse: CriterionScore; // Task Achievement (T1) / Task Response (T2)
    coherenceCohesion: CriterionScore;
    lexicalResource: CriterionScore;
    grammaticalRange: CriterionScore;
  };
  examinerComment: string;
  strengths: string[];
  improvements: string[];
  errors: LanguageError[];
  vocabularyUpgrades: { original: string; better: string }[];
  improvedVersion: string;
}

export interface WritingAssessment {
  band: number;
  tasks: WritingTaskAssessment[];
}

/** Objective evidence measured from the recording (word timestamps from Whisper). */
export interface SpeechMetrics {
  words: number;
  durationSec: number;
  wpm: number; // words per minute while speaking
  pauses: number; // gaps >= 0.5 s
  longPauses: number; // gaps >= 1.5 s
  longestPauseSec: number;
  pauseRatio: number; // share of speaking time spent in pauses
  fillers: number; // um / uh / er ...
  repeats: number; // immediate word repetitions
  avgConfidence: number; // mean Whisper word probability (clarity proxy)
  unclearWords: string[];
}

export interface SpeakingAssessment {
  band: number;
  /** Which engine produced the transcript. */
  engine?: "groq" | "whisper" | "gemini";
  metrics?: SpeechMetrics;
  criteria: {
    fluencyCoherence: CriterionScore;
    lexicalResource: CriterionScore;
    grammaticalRange: CriterionScore;
    pronunciation: CriterionScore;
  };
  examinerComment: string;
  strengths: string[];
  improvements: string[];
  errors: LanguageError[];
  pronunciationNotes: string[];
  transcript: { part: number; question: string; answer: string; durationSec?: number; metrics?: SpeechMetrics }[];
  modelAnswers: { question: string; answer: string }[];
}

export interface SectionResult {
  band: number | null;
  raw?: number;
  total?: number;
  items?: ItemResult[];
  writing?: WritingAssessment;
  speaking?: SpeakingAssessment;
}

export interface Recording {
  part: number;
  index: number;
  question: string;
  file: string; // file name inside data/recordings/<attemptId>/
  durationSec: number;
  /** Filled in the background right after upload so marking does not have to wait for it. */
  transcript?: string;
  metrics?: SpeechMetrics;
  sttEngine?: "groq" | "whisper";
}

export type SectionStatus = "pending" | "in_progress" | "scoring" | "completed" | "error";

export interface AttemptSection {
  skill: Skill;
  testId: string;
  status: SectionStatus;
  startedAt?: string;
  completedAt?: string;
  timeSpentSec?: number;
  answers?: Record<string, string>;
  flags?: number[];
  writing?: Record<string, string>; // task number -> text
  recordings?: Recording[];
  result?: SectionResult;
  error?: string;
}

export interface Attempt {
  id: string;
  kind: "full" | "section" | "practice";
  mode: "exam" | "practice";
  module: Module;
  title: string;
  createdAt: string;
  completedAt?: string;
  status: "in_progress" | "completed";
  currentSection: number;
  sections: AttemptSection[];
  overallBand?: number | null;
  aiReview?: string;
}

// ─── Profile & coach ───
export interface Profile {
  name: string;
  module: Module;
  targetBand: number;
  targetSkillBands?: Partial<Record<Skill, number>>;
  examDate?: string;
  destination?: string; // country / university
  purpose?: string;
  currentLevel?: string; // self-estimate
  dailyMinutes?: number;
  nativeLanguage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudyPlan {
  createdAt: string;
  summary: string;
  predictedBand: number | null;
  focusAreas: { title: string; skill: Skill | "general"; why: string; actions: string[] }[];
  weeklyPlan: {
    day: string;
    tasks: { title: string; skill: Skill | "general"; minutes: number; link?: string }[];
  }[];
  tips: string[];
}

export interface ChatMessage {
  role: "user" | "coach";
  text: string;
  at: string;
}

export interface CoachState {
  plan?: StudyPlan;
  chat: ChatMessage[];
}
