import type { TestRecord } from "@/lib/types";
import { SEED_LISTENING_1 } from "./listening1";
import { SEED_READING_1 } from "./reading1";
import { SEED_SPEAKING_1, SEED_SPEAKING_2, SEED_WRITING_1, SEED_WRITING_2 } from "./writing-speaking";

/** Hand-written, answer-key-verified tests bundled with the app (work offline, no AI quota needed). */
export const SEED_TESTS: TestRecord[] = [
  SEED_LISTENING_1,
  SEED_READING_1,
  SEED_WRITING_1,
  SEED_WRITING_2,
  SEED_SPEAKING_1,
  SEED_SPEAKING_2,
];
