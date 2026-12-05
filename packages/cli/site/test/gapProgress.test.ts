import { describe, it, expect } from 'vitest';
import type { Concept, Domain, MatchV1, StateV1 } from '@/composables/useTopicData';
import {
  applyProgress,
  conceptIndex,
  gapProgress,
  improvedByLearning,
  liftRating,
  progressRating,
} from '@/components/match/gapProgress';
import {
  baseRatingOf,
  domainCounts,
  nextGaps,
  ratingOf,
  targetDomains,
  targetGapProgress,
} from '@/components/match/matchUtils';

function concept(slug: string, over: Partial<Concept> = {}): Concept {
  return {
    name: slug,
    slug,
    status: 'unexplored',
    confidence: 0,
    practice_count: 0,
    explain_count: 0,
    last_explained: null,
    last_practiced: null,
    details: [],
    ...over,
  };
}

const started = { status: 'in_progress', confidence: 0.2, explain_count: 1 } as const;
const mastered = { status: 'mastered', confidence: 0.8, practice_count: 2 } as const;

describe('progressRating', () => {
  it('is none for an untouched lesson', () => {
    expect(progressRating(concept('a'))).toBe('none');
    expect(progressRating(null)).toBe('none');
  });
  it('is yellow once the learner starts, even if a practice went badly', () => {
    expect(progressRating(concept('a', started))).toBe('yellow');
    expect(progressRating(concept('a', { status: 'needs_practice' }))).toBe('yellow');
    expect(progressRating(concept('a', { explain_count: 1 }))).toBe('yellow');
  });
  it('is green when mastered', () => {
    expect(progressRating(concept('a', mastered))).toBe('green');
  });
});

describe('liftRating', () => {
  it('turns red → yellow → green as mastery rises', () => {
    expect(liftRating('red', concept('a'))).toBe('red');
    expect(liftRating('red', concept('a', started))).toBe('yellow');
    expect(liftRating('red', concept('a', mastered))).toBe('green');
    expect(liftRating('yellow', concept('a', mastered))).toBe('green');
  });
  it('never lowers a rating', () => {
    expect(liftRating('green', concept('a'))).toBe('green');
    expect(liftRating('yellow', concept('a', started))).toBe('yellow');
  });
  it('leaves unrated skills unrated', () => {
    expect(liftRating('none', concept('a', mastered))).toBe('none');
  });
  it('flags skills learning improved', () => {
    expect(improvedByLearning('red', concept('a', started))).toBe(true);
    expect(improvedByLearning('yellow', concept('a', started))).toBe(false);
    expect(improvedByLearning('green', concept('a', mastered))).toBe(false);
  });
});

describe('gap list (target gaps)', () => {
  const states: StateV1[] = [
    {
      version: 1,
      topic: 'A',
      slug: 'a',
      created: '2026-12-05',
      domains: [{ name: 'D', slug: 'd', concepts: [concept('system-design', started)] }],
    },
    {
      version: 1,
      topic: 'B',
      slug: 'b',
      created: '2026-12-05',
      domains: [
        {
          name: 'D',
          slug: 'd',
          concepts: [concept('system-design'), concept('code-review', mastered)],
        },
      ],
    },
  ];

  it('indexes concepts across topics, keeping the most advanced', () => {
    const idx = conceptIndex(states);
    expect(idx.get('system-design')?.status).toBe('in_progress');
    expect(idx.get('code-review')?.status).toBe('mastered');
  });

  it('lifts each skill by the lesson with the same slug and keeps the baseline', () => {
    const skills = [
      { slug: 'system-design', name: 'System design', rating: 'red' as const },
      { slug: 'code-review', name: 'Code review', rating: 'yellow' as const },
      { slug: 'on-call', name: 'On-call', rating: 'red' as const },
    ];
    const out = applyProgress(skills, conceptIndex(states));
    expect(out.map((s) => [s.slug, s.baseRating, s.rating, s.improved])).toEqual([
      ['system-design', 'red', 'yellow', true],
      ['code-review', 'yellow', 'green', true],
      ['on-call', 'red', 'red', false],
    ]);
    expect(out[0].name).toBe('System design');
    expect(gapProgress(out.map((s) => ({ base: s.baseRating, now: s.rating })))).toEqual({
      gaps: 3,
      closed: 1,
      closing: 1,
      ratio: 1 / 3,
    });
  });

  it('counts no gaps as complete', () => {
    expect(gapProgress([{ base: 'green', now: 'green' }]).ratio).toBe(1);
  });
});

describe('course match with learning progress', () => {
  const domains: Domain[] = [
    { name: '59 → 61: SDE II', slug: 'p61', concepts: [concept('old', mastered)] },
    {
      name: '61 → 63: Senior SDE',
      slug: 'p63',
      concepts: [concept('design', mastered), concept('mentoring', started), concept('ops')],
    },
    { name: '63 → 65: Principal SDE', slug: 'p65', concepts: [concept('strategy')] },
  ];
  const state: StateV1 = { version: 1, topic: 'MS', slug: 'ms', created: '', domains };
  const match: MatchV1 = {
    version: 1,
    topic: 'MS',
    created: '2026-12-05',
    currentLevel: '61',
    targetLevel: '63',
    concepts: {
      old: { rating: 'green' },
      design: { rating: 'red' },
      mentoring: { rating: 'red' },
      ops: { rating: 'yellow' },
      strategy: { rating: 'red' },
    },
  };

  it('shows the lifted rating and keeps the resume baseline', () => {
    expect(baseRatingOf(match, 'design')).toBe('red');
    expect(ratingOf(match, domains[1].concepts[0])).toBe('green');
    expect(domainCounts(match, domains[1])).toEqual({ green: 1, yellow: 2, red: 0, none: 0 });
  });

  it('scopes progress to the promotions between current and target level', () => {
    expect(targetDomains(state, match).map((d) => d.slug)).toEqual(['p63']);
    expect(targetGapProgress(state, match)).toEqual({
      gaps: 3,
      closed: 1,
      closing: 1,
      ratio: 1 / 3,
    });
  });

  it('drops closed gaps from "Start here"', () => {
    const next = nextGaps(state, match);
    expect(next?.domain.slug).toBe('p63');
    expect(next?.concepts.map((c) => c.slug)).toEqual(['mentoring', 'ops']);
  });
});
