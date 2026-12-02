export interface Resource {
  title: string;
  url: string;
  desc: string;
  tag: "Official" | "Free" | "Community" | "Paid";
}

export const RESOURCE_GROUPS: { title: string; blurb: string; items: Resource[] }[] = [
  {
    title: "Official sources (start here)",
    blurb: "IELTS is owned by the British Council, IDP and Cambridge University Press & Assessment. These pages show the real format, rules and sample material.",
    items: [
      { title: "IELTS.org — preparation resources", url: "https://ielts.org/take-a-test/preparation-resources", desc: "Official practice materials, sample tests, webinars and apps from the test owners.", tag: "Official" },
      { title: "British Council — IELTS test format", url: "https://takeielts.britishcouncil.org/take-ielts/ielts-test-format", desc: "Official description of every section, timing and question type.", tag: "Official" },
      { title: "British Council — Prepare for IELTS", url: "https://takeielts.britishcouncil.org/prepare", desc: "Free practice tests, webinars, tips and the IELTS Ready programme.", tag: "Free" },
      { title: "IELTS Ready Member (British Council)", url: "https://takeielts.britishcouncil.org/take-ielts/prepare/ielts-ready/member", desc: "Free practice tests and materials; extra premium material is available if you book with the British Council.", tag: "Free" },
      { title: "LearnEnglish — IELTS preparation", url: "https://learnenglish.britishcouncil.org/ielts-preparation", desc: "British Council lessons and tips for all four skills.", tag: "Free" },
      { title: "IDP — Prepare for IELTS", url: "https://www.idp.com/australia/ielts/prepare-for-ielts/", desc: "IDP's preparation hub: free tools, practice material and optional coaching (offers vary by country).", tag: "Official" },
    ],
  },
  {
    title: "Writing & Speaking help",
    blurb: "Free lessons from experienced teachers. Use them to learn structures, then practise and get feedback here.",
    items: [
      { title: "IELTS Liz", url: "https://ieltsliz.com", desc: "Huge free library of lessons, model answers and Speaking topics for every band.", tag: "Community" },
      { title: "IELTS Simon", url: "https://www.ielts-simon.com", desc: "Writing Task 1 and 2 model answers by a former examiner.", tag: "Community" },
      { title: "IELTS Advantage", url: "https://www.ieltsadvantage.com", desc: "Clear Writing and Speaking strategy guides.", tag: "Community" },
    ],
  },
  {
    title: "Listening & Reading input",
    blurb: "Your score depends on how much English you absorb. Read and listen daily, then practise exam skills on top.",
    items: [
      { title: "BBC Learning English", url: "https://www.bbc.co.uk/learningenglish", desc: "6-minute English, news and vocabulary podcasts in British English.", tag: "Free" },
      { title: "TED Talks", url: "https://www.ted.com/talks", desc: "Academic-style talks with transcripts — ideal for Section 4 and Part 3 ideas.", tag: "Free" },
      { title: "Scientific American / BBC Future / National Geographic", url: "https://www.bbc.com/future", desc: "Articles in the style of IELTS Academic Reading passages.", tag: "Free" },
    ],
  },
  {
    title: "Vocabulary & grammar",
    blurb: "A precise, topic-based vocabulary is the fastest way to lift Lexical Resource in Writing and Speaking.",
    items: [
      { title: "Cambridge Dictionary", url: "https://dictionary.cambridge.org", desc: "Definitions, collocations and example sentences, with British and American audio.", tag: "Free" },
      { title: "Academic Word List (Victoria University of Wellington)", url: "https://www.victoria.ac.nz/lals/resources/academicwordlist", desc: "The 570 word families that occur most often in academic texts.", tag: "Free" },
      { title: "English Grammar in Use — Raymond Murphy (Cambridge)", url: "https://www.cambridge.org/elt/englishgrammarinuse", desc: "The classic self-study grammar book (paid).", tag: "Paid" },
    ],
  },
  {
    title: "Official practice books",
    blurb: "Cambridge IELTS books contain genuine past papers with audio — the most realistic extra practice you can buy.",
    items: [
      { title: "Cambridge IELTS practice test books", url: "https://www.cambridgeenglish.org/exams-and-tests/ielts/", desc: "Authentic past papers with answer keys and audio (paid). Use them for full-length timed practice after you have worked through this app.", tag: "Paid" },
    ],
  },
];

export const FORMAT = [
  { skill: "Listening", time: "30 min (+ 2 min check on computer)", detail: "4 recordings, 40 questions. Played once. Accents: British, Australian, American, Canadian, New Zealand." },
  { skill: "Reading", time: "60 min", detail: "Academic: 3 long passages, 40 questions. General Training: 3 sections of increasing difficulty. No extra time to transfer answers." },
  { skill: "Writing", time: "60 min", detail: "Task 1 (≥150 words, ~20 min): Academic — describe a graph, chart, table, process or map; General — write a letter. Task 2 (≥250 words, ~40 min): essay. Task 2 counts double." },
  { skill: "Speaking", time: "11–14 min", detail: "Face-to-face interview with an examiner. Part 1: introduction and everyday questions. Part 2: 1–2 minute talk on a card (1 minute to prepare). Part 3: abstract discussion." },
];

export const BAND_TABLE = {
  listening: [["39–40", 9], ["37–38", 8.5], ["35–36", 8], ["32–34", 7.5], ["30–31", 7], ["26–29", 6.5], ["23–25", 6], ["18–22", 5.5], ["16–17", 5], ["13–15", 4.5], ["10–12", 4]],
  readingAcademic: [["39–40", 9], ["37–38", 8.5], ["35–36", 8], ["33–34", 7.5], ["30–32", 7], ["27–29", 6.5], ["23–26", 6], ["19–22", 5.5], ["15–18", 5], ["13–14", 4.5], ["10–12", 4]],
} as const;

export interface Strategy {
  title: string;
  skill: "Listening" | "Reading" | "Writing" | "Speaking";
  tips: string[];
}

export const STRATEGIES: Strategy[] = [
  {
    skill: "Reading",
    title: "True / False / Not Given (and Yes / No / Not Given)",
    tips: [
      "TRUE = the passage says the same thing in different words. FALSE = the passage says the opposite or something incompatible. NOT GIVEN = the passage never says it — you cannot tell either way.",
      "Never use your own knowledge. Judge only by the text.",
      "Find the exact sentence first, then compare every detail: quantity (all/some/most), time, comparison, certainty (may/will).",
      "Be careful with NOT GIVEN vs FALSE: if the text mentions the topic but not the specific claim, it is NOT GIVEN. FALSE needs a direct contradiction.",
      "For Yes/No/Not Given the question is about the WRITER'S opinion — facts reported from other people don't count unless the writer agrees.",
      "Questions follow the order of the passage.",
    ],
  },
  {
    skill: "Reading",
    title: "Matching headings",
    tips: [
      "Skim the first and last sentence of each paragraph — the main idea is usually there.",
      "Do the paragraphs with an obvious heading first, then cross them off.",
      "A heading must cover the WHOLE paragraph, not just one detail. Wrong headings usually match one sentence only.",
      "There are more headings than paragraphs; the extras are distractors.",
    ],
  },
  {
    skill: "Reading",
    title: "Completion tasks (sentences, notes, summary, table, flow chart)",
    tips: [
      "Read the word limit twice: “NO MORE THAN TWO WORDS” means 1 or 2 words. Hyphenated words count as one.",
      "Answers are copied exactly from the passage — never change the form of the word.",
      "Predict the type of word needed (noun, number, adjective) before you search.",
      "Check spelling. A misspelt word is marked wrong.",
      "With a word bank: eliminate the grammatically impossible options first.",
    ],
  },
  {
    skill: "Reading",
    title: "Multiple choice & matching information",
    tips: [
      "Read all options, then find the relevant part of the passage. Wrong options are often true but irrelevant, or use words from the text in a wrong context.",
      "Matching information: the same paragraph can be used more than once and the information may be hidden in one sentence. Don't read every paragraph in full — scan for names, numbers and key nouns.",
      "Time plan: 20 minutes per passage. If stuck, guess and move on — there is no negative marking.",
    ],
  },
  {
    skill: "Listening",
    title: "Form, note and table completion (Sections 1 & 4)",
    tips: [
      "Use the 30 seconds before each part to underline the key words and predict the answer type (name, number, date).",
      "Expect corrections: “It's the 14th — no, sorry, the 15th”. The final version is the answer.",
      "Practise letters and numbers: names are spelled out; telephone numbers are read in groups.",
      "Write as you listen; check spelling and the word limit at the end.",
    ],
  },
  {
    skill: "Listening",
    title: "Multiple choice, matching and maps",
    tips: [
      "The speaker often mentions all options. Listen for the one that matches the question's meaning, not the one with identical words.",
      "Maps: before the audio starts, find the starting point and the compass direction. Follow phrases like “opposite”, “next to”, “on your left” as they are spoken.",
      "If you miss an answer, let it go immediately — you will lose the next one if you dwell on it.",
    ],
  },
  {
    skill: "Writing",
    title: "Task 1 (Academic) — describe visual information",
    tips: [
      "Paragraph 1: paraphrase the question in one sentence. Paragraph 2: a clear OVERVIEW of the main trend(s) or the main stages — this is the single most important element for Band 6+. Paragraphs 3–4: key features with accurate data, grouped logically.",
      "Do not give opinions, reasons or predictions. Do not list every number.",
      "Use a range of comparison and trend language: rose sharply, peaked at, levelled off, accounted for, twice as high as.",
      "Process: use the passive and sequencing language (first, then, after that, finally). Maps: describe changes (demolished, replaced, extended).",
      "Aim for 160–190 words in 20 minutes.",
    ],
  },
  {
    skill: "Writing",
    title: "Task 1 (General Training) — letters",
    tips: [
      "Cover every bullet point, each with some detail.",
      "Choose the tone: formal (Dear Sir or Madam … Yours faithfully), semi-formal, or informal (Dear Sam … Best wishes).",
      "State the purpose of the letter in the first sentence.",
    ],
  },
  {
    skill: "Writing",
    title: "Task 2 — the essay",
    tips: [
      "Spend 5 minutes planning: decide your position and 2 main points, each with an explanation and an example.",
      "Answer the exact question: opinion → say clearly whether you agree; discussion → cover both views then give your own; two-part → answer both questions.",
      "Structure: introduction (paraphrase + position) → two body paragraphs (topic sentence, explanation, example) → conclusion. 260–300 words.",
      "Develop fewer ideas fully rather than listing many. Avoid memorised templates — examiners penalise them.",
      "Leave 3 minutes to check articles, plurals, verb tenses and spelling.",
    ],
  },
  {
    skill: "Speaking",
    title: "Part 1 — interview",
    tips: [
      "Answer in 2–4 sentences: direct answer + reason + short example. One-word answers lower your Fluency score.",
      "Speak naturally; don't memorise answers. Examiners notice.",
      "If you do not understand a question, politely ask: “Could you repeat that, please?”",
    ],
  },
  {
    skill: "Speaking",
    title: "Part 2 — the long turn",
    tips: [
      "Use the minute to note 4–5 keywords, one for each prompt on the card, plus one story or example.",
      "Aim to speak for the full 2 minutes. Past → present → future is a useful frame (what happened, how it affected you, how you feel now).",
      "If you run out of ideas, add feelings, details, a comparison or a second example — but keep talking.",
    ],
  },
  {
    skill: "Speaking",
    title: "Part 3 — the discussion",
    tips: [
      "Extend answers with reasons and examples: “I think … mainly because … For instance …”.",
      "Use language for opinions, comparisons, speculation and changes over time (“In the past … nowadays … in the future …”).",
      "It's fine to say “That's an interesting question — let me think” — it's much better than a long silence.",
      "Aim for accurate complex sentences and precise topic vocabulary, not rare words used wrongly.",
    ],
  },
];
