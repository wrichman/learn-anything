import type { Concept, TopicFiles } from '@/composables/useTopicData';
import type { RatingOrNone } from './matchUtils';

/** Lowercase letters and digits only, so "Scope & Closures" matches "Scope-Closures-2026-05-24.md". */
function squash(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

function baseName(path: string): string {
  return path.split('/').pop() ?? path;
}

/**
 * Files the learning workflows wrote for one concept:
 * - sessions/<domain>/<Concept-Name>-YYYY-MM-DD.md  (explain)
 * - exercises/<concept-slug>/...                      (practice)
 * - quizzes/<concept-slug>/<name>-quiz-<ts>.json      (quiz)
 * Newest first (file names end in dates).
 */
export function lessonFiles(files: TopicFiles | null, concept: Concept) {
  const name = squash(concept.name);
  const newestFirst = (a: string, b: string) => baseName(b).localeCompare(baseName(a));
  const sessions = (files?.sessions ?? [])
    .filter((p) => {
      const file = baseName(p).replace(/-\d{4}-\d{2}-\d{2}.*$/, '');
      return squash(file) === name;
    })
    .sort(newestFirst);
  const inFolder = (list: string[], root: string) =>
    list.filter((p) => p.startsWith(`${root}/${concept.slug}/`)).sort(newestFirst);
  return {
    sessions,
    exercises: inFolder(files?.exercises ?? [], 'exercises'),
    quizzes: inFolder(files?.quizzes ?? [], 'quizzes'),
  };
}

export type LessonStep = 'learn' | 'practice' | 'quiz';

/**
 * The mix of instruction, practice and quizzing for a lesson, based on the
 * skill match:
 * - gap (red): learn it, practise it, then quiz to lock it in
 * - partial (yellow): quick refresh, then practice and quiz to close the gap
 * - already have (green): quiz to confirm; learning and practice are optional
 */
export function lessonPlan(rating: RatingOrNone): { step: LessonStep; optional: boolean }[] {
  if (rating === 'green') {
    return [
      { step: 'quiz', optional: false },
      { step: 'learn', optional: true },
      { step: 'practice', optional: true },
    ];
  }
  return [
    { step: 'learn', optional: false },
    { step: 'practice', optional: false },
    { step: 'quiz', optional: false },
  ];
}
