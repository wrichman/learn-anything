/* ================================================================== */
/*  gapProgress — learning closes skill gaps                           */
/*                                                                     */
/*  A skill's rating starts from the resume match (match.json, or the  */
/*  target gap list). As the learner works through the lesson with the */
/*  /learn commands, state.json records status and confidence. The     */
/*  rating shown is the better of the two, so gaps turn red → yellow → */
/*  green as mastery rises, and never get worse.                       */
/* ================================================================== */

import type { Concept, MatchRating, StateV1 } from '@/composables/useTopicData';

export type RatingOrNone = MatchRating | 'none';

const RANK: Record<RatingOrNone, number> = { none: 0, red: 1, yellow: 2, green: 3 };

/** The learner has done something with this concept: explained, practised or quizzed it. */
export function isTouched(
  c: Pick<Concept, 'status' | 'explain_count' | 'practice_count' | 'confidence'>,
): boolean {
  return (
    c.status !== 'unexplored' || c.explain_count > 0 || c.practice_count > 0 || c.confidence > 0
  );
}

/** What learning alone says: mastered → green, started → yellow, untouched → none. */
export function progressRating(concept: Concept | null | undefined): RatingOrNone {
  if (!concept) return 'none';
  if (concept.status === 'mastered') return 'green';
  return isTouched(concept) ? 'yellow' : 'none';
}

/** The better of two ratings. A rated gap is never lowered by learning. */
export function bestRating(a: RatingOrNone, b: RatingOrNone): RatingOrNone {
  return RANK[a] >= RANK[b] ? a : b;
}

/** The rating to show: the resume baseline, lifted by learning progress. */
export function liftRating(base: RatingOrNone, concept: Concept | null | undefined): RatingOrNone {
  // Unrated skills stay unrated: they are not part of the gap analysis.
  if (base === 'none') return 'none';
  return bestRating(base, progressRating(concept));
}

/** True when learning moved this skill up from its resume rating. */
export function improvedByLearning(
  base: RatingOrNone,
  concept: Concept | null | undefined,
): boolean {
  return base !== 'none' && RANK[liftRating(base, concept)] > RANK[base];
}

/**
 * Concepts across every topic, by slug, so a gap list that is not tied to one
 * course can find the lesson for a skill. When two topics share a slug, the
 * more advanced one wins.
 */
export function conceptIndex(states: Iterable<StateV1>): Map<string, Concept> {
  const out = new Map<string, Concept>();
  for (const s of states) {
    for (const d of s.domains) {
      for (const c of d.concepts) {
        const prev = out.get(c.slug);
        if (!prev || RANK[progressRating(c)] > RANK[progressRating(prev)]) out.set(c.slug, c);
      }
    }
  }
  return out;
}

export interface RatedSkill {
  slug: string;
  rating: MatchRating;
}

export type ProgressedSkill<T extends RatedSkill> = T & {
  /** The rating from the resume, before any learning. */
  baseRating: MatchRating;
  /** True when learning lifted the rating. */
  improved: boolean;
};

/**
 * Lift each skill's rating by the learner's progress on the lesson with the same slug.
 * Works for the target gap list (GapListV1.skills) or any list of { slug, rating }.
 */
export function applyProgress<T extends RatedSkill>(
  skills: readonly T[],
  concepts: Map<string, Concept>,
): ProgressedSkill<T>[] {
  return skills.map((s) => {
    const c = concepts.get(s.slug);
    const lifted = liftRating(s.rating, c) as MatchRating;
    return { ...s, rating: lifted, baseRating: s.rating, improved: lifted !== s.rating };
  });
}

export interface GapProgress {
  /** Skills that started red or yellow. */
  gaps: number;
  /** Of those, now green. */
  closed: number;
  /** Of those, moved up but not yet green (red → yellow). */
  closing: number;
  /** closed / gaps, 0–1 (1 when there were no gaps). */
  ratio: number;
}

/** How far learning has taken the learner toward the target: gaps closed out of gaps found. */
export function gapProgress(
  pairs: Iterable<{ base: RatingOrNone; now: RatingOrNone }>,
): GapProgress {
  let gaps = 0;
  let closed = 0;
  let closing = 0;
  for (const { base, now } of pairs) {
    if (base !== 'red' && base !== 'yellow') continue;
    gaps++;
    if (now === 'green') closed++;
    else if (RANK[now] > RANK[base]) closing++;
  }
  return { gaps, closed, closing, ratio: gaps ? closed / gaps : 1 };
}
