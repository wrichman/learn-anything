import type { Concept, Domain, MatchRating, MatchV1, StateV1 } from '@/composables/useTopicData';

export type RatingOrNone = MatchRating | 'none';

export function ratingOf(match: MatchV1 | null | undefined, conceptSlug: string): RatingOrNone {
  const r = match?.concepts?.[conceptSlug]?.rating;
  return r === 'green' || r === 'yellow' || r === 'red' ? r : 'none';
}

export function domainCounts(
  match: MatchV1 | null | undefined,
  domain: Domain,
): Record<RatingOrNone, number> {
  const out: Record<RatingOrNone, number> = { green: 0, yellow: 0, red: 0, none: 0 };
  for (const c of domain.concepts) out[ratingOf(match, c.slug)]++;
  return out;
}

/** "62 → 63: Senior SDE" → "62". Career-course sections are named "<from> → <to>: …". */
function promotionFrom(domain: Domain): string | null {
  const m = domain.name.match(/^\s*([^\s→]+)\s*→/);
  return m ? m[1] : null;
}

/**
 * The lessons to take first: gaps (then partials) in the learner's next promotion,
 * i.e. the section starting at their current level, else the first section with gaps.
 */
export function nextGaps(
  state: StateV1,
  match: MatchV1,
): { domain: Domain; concepts: Concept[] } | null {
  const fromCurrent = match.currentLevel
    ? state.domains.findIndex((d) => promotionFrom(d) === match.currentLevel)
    : -1;
  const ordered = fromCurrent >= 0 ? state.domains.slice(fromCurrent) : state.domains;

  for (const wanted of ['red', 'yellow'] as const) {
    for (const domain of ordered) {
      const concepts = domain.concepts.filter((c) => ratingOf(match, c.slug) === wanted);
      if (concepts.length > 0) return { domain, concepts };
    }
  }
  return null;
}
