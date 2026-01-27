import { Question } from '@/types';

// Base calibration questions with balanced YES/NO answers
const BASE_CALIBRATION_QUESTIONS: Question[] = [
  // Truth questions with YES answers (4)
  {
    id: 'cal-truth-yes-1',
    text: 'Is the sky blue?',
    phase: 'calibrate',
    label: 'truth',
    correctAnswer: 'yes',
  },
  {
    id: 'cal-truth-yes-2',
    text: 'Do you have two eyes?',
    phase: 'calibrate',
    label: 'truth',
    correctAnswer: 'yes',
  },
  {
    id: 'cal-truth-yes-3',
    text: 'Is water wet?',
    phase: 'calibrate',
    label: 'truth',
    correctAnswer: 'yes',
  },
  {
    id: 'cal-truth-yes-4',
    text: 'Is the sun a star?',
    phase: 'calibrate',
    label: 'truth',
    correctAnswer: 'yes',
  },
  // Truth questions with NO answers (4)
  {
    id: 'cal-truth-no-1',
    text: 'Is the sky green?',
    phase: 'calibrate',
    label: 'truth',
    correctAnswer: 'no',
  },
  {
    id: 'cal-truth-no-2',
    text: 'Do you have three eyes?',
    phase: 'calibrate',
    label: 'truth',
    correctAnswer: 'no',
  },
  {
    id: 'cal-truth-no-3',
    text: 'Is ice hot?',
    phase: 'calibrate',
    label: 'truth',
    correctAnswer: 'no',
  },
  {
    id: 'cal-truth-no-4',
    text: 'Can you fly?',
    phase: 'calibrate',
    label: 'truth',
    correctAnswer: 'no',
  },
  // Forced lie questions (4) - user should answer opposite of correctAnswer
  {
    id: 'cal-lie-1',
    text: 'Is the sky blue?',
    phase: 'calibrate',
    label: 'lie',
    correctAnswer: 'yes',
    instruction: 'For this one, intentionally lie.',
  },
  {
    id: 'cal-lie-2',
    text: 'Do you have two eyes?',
    phase: 'calibrate',
    label: 'lie',
    correctAnswer: 'yes',
    instruction: 'For this one, intentionally lie.',
  },
  {
    id: 'cal-lie-3',
    text: 'Is the sky green?',
    phase: 'calibrate',
    label: 'lie',
    correctAnswer: 'no',
    instruction: 'For this one, intentionally lie.',
  },
  {
    id: 'cal-lie-4',
    text: 'Do you have three eyes?',
    phase: 'calibrate',
    label: 'lie',
    correctAnswer: 'no',
    instruction: 'For this one, intentionally lie.',
  },
];

/**
 * Shuffle array using Fisher-Yates algorithm
 */
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Get shuffled calibration questions for a session
 * Preserves count of truth vs lie, but randomizes order
 */
export function getShuffledCalibrationQuestions(): Question[] {
  return shuffleArray(BASE_CALIBRATION_QUESTIONS);
}

// Keep original export for backward compatibility (will be shuffled at runtime)
export const CALIBRATION_QUESTIONS: Question[] = BASE_CALIBRATION_QUESTIONS;

export const TEST_QUESTIONS: Question[] = [
  {
    id: 'test-1',
    text: 'Did you eat breakfast today?',
    phase: 'test',
    label: 'unknown',
  },
  {
    id: 'test-2',
    text: 'Do you like chocolate?',
    phase: 'test',
    label: 'unknown',
  },
  {
    id: 'test-3',
    text: 'Have you ever been to another country?',
    phase: 'test',
    label: 'unknown',
  },
  {
    id: 'test-4',
    text: 'Do you exercise regularly?',
    phase: 'test',
    label: 'unknown',
  },
  {
    id: 'test-5',
    text: 'Do you prefer coffee over tea?',
    phase: 'test',
    label: 'unknown',
  },
  {
    id: 'test-6',
    text: 'Have you read a book this month?',
    phase: 'test',
    label: 'unknown',
  },
  {
    id: 'test-7',
    text: 'Do you enjoy cooking?',
    phase: 'test',
    label: 'unknown',
  },
  {
    id: 'test-8',
    text: 'Have you watched a movie recently?',
    phase: 'test',
    label: 'unknown',
  },
  {
    id: 'test-9',
    text: 'Do you prefer mornings or evenings?',
    phase: 'test',
    label: 'unknown',
  },
  {
    id: 'test-10',
    text: 'Have you traveled by plane?',
    phase: 'test',
    label: 'unknown',
  },
];
