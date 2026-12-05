import type { Concept, Domain, MatchV1, StateV1 } from '@/composables/useTopicData';
import { gapProgress, liftRating, type GapProgress, type RatingOrNone } from './gapProgress';

export type { RatingOrNone } from './gapProgress';

/** The rating from the resume match alone, before any learning. */
export function baseRatingOf(match: MatchV1 | null | undefined, conceptSlug: string): RatingOrNone {
  const r = match?.concepts?.[conceptSlug]?.rating;
  return r === 'green' || r === 'yellow' || r === 'red' ? r : 'none';
}

/**
 * The rating to show: the resume match, lifted by the learner's progress on the
 * lesson (state.json), so gaps turn red → yellow → green as mastery rises.
 */
export function ratingOf(match: MatchV1 | null | undefined, concept: Concept): RatingOrNone {
  return liftRating(baseRatingOf(match, concept.slug), concept);
}

export function domainCounts(
  match: MatchV1 | null | undefined,
  domain: Domain,
): Record<RatingOrNone, number> {
  const out: Record<RatingOrNone, number> = { green: 0, yellow: 0, red: 0, none: 0 };
  for (const c of domain.concepts) out[ratingOf(match, c)]++;
  return out;
}

/** "62 → 63: Senior SDE" → "62". Career-course sections are named "<from> → <to>: …". */
function promotionFrom(domain: Domain): string | null {
  const m = domain.name.match(/^\s*([^\s→]+)\s*→/);
  return m ? m[1] : null;
}

/** "62 → 63: Senior SDE" → "63". */
function promotionTo(domain: Domain): string | null {
  const m = domain.name.match(/→\s*([^\s:]+)/);
  return m ? m[1] : null;
}

/**
 * The sections between the learner's current level and their target, i.e. the
 * promotions they are working toward. Falls back to every section when the
 * course isn't a career ladder or the levels aren't known.
 */
export function targetDomains(state: StateV1, match: MatchV1): Domain[] {
  const from = match.currentLevel
    ? state.domains.findIndex((d) => promotionFrom(d) === match.currentLevel)
    : -1;
  if (from < 0) return state.domains;
  const to = match.targetLevel
    ? state.domains.findIndex((d, i) => i >= from && promotionTo(d) === match.targetLevel)
    : from;
  return state.domains.slice(from, (to >= from ? to : from) + 1);
}

/** Gaps closed by learning, toward the target level. */
export function targetGapProgress(state: StateV1, match: MatchV1): GapProgress {
  return gapProgress(
    targetDomains(state, match).flatMap((d) =>
      d.concepts.map((c) => ({ base: baseRatingOf(match, c.slug), now: ratingOf(match, c) })),
    ),
  );
}

/**
 * The lessons to take first: gaps (then partials) in the learner's next promotion,
 * i.e. the section starting at their current level, else the first section with gaps.
 * Uses the lifted rating, so a gap the learner has closed drops off the list,
 * and finishes the promotions up to the target level before looking past it.
 */
export function nextGaps(
  state: StateV1,
  match: MatchV1,
): { domain: Domain; concepts: Concept[] } | null {
  const fromCurrent = match.currentLevel
    ? state.domains.findIndex((d) => promotionFrom(d) === match.currentLevel)
    : -1;
  const ordered = fromCurrent >= 0 ? state.domains.slice(fromCurrent) : state.domains;
  // Finish the promotions up to the target before looking past it.
  const target = targetDomains(state, match);
  const beyond = ordered.filter((d) => !target.includes(d));

  for (const group of [target, beyond]) {
    for (const wanted of ['red', 'yellow'] as const) {
      for (const domain of group) {
        const concepts = domain.concepts.filter((c) => ratingOf(match, c) === wanted);
        if (concepts.length > 0) return { domain, concepts };
      }
    }
  }
  return null;
}
