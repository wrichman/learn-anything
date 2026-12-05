import { describe, it, expect } from 'vitest';
import {
  matchMentorLessons,
  mentorsIn,
  resolveGaps,
  type GapListLike,
  type GapSkill,
  type MentorCatalog,
  type UserProfile,
} from '@/composables/useMentorMatch';
import defaultCatalog from '@/data/profiles.default.json';
import demoGaps from '@/data/mentor-demo-gaps.json';

function user(id: string, level: string, skills: string[], company = 'microsoft'): UserProfile {
  return {
    id,
    name: id,
    company,
    level,
    field: 'Software Engineering',
    courses: [
      {
        id: `${id}-c`,
        title: 'Course',
        skills,
        lessons: [{ id: 'l1', title: `${id} lesson`, skills }],
      },
    ],
  };
}

const target = { company: 'microsoft', field: 'Software Engineering', level: '63' };
const gap = (slug: string, rating: GapSkill['rating'] = 'red'): GapSkill => ({
  slug,
  name: slug,
  rating,
});

describe('matchMentorLessons', () => {
  it('only matches red and yellow gaps, red first', () => {
    const catalog: MentorCatalog = { version: 1, users: [user('a', '63', ['x', 'y', 'z'])] };
    const out = matchMentorLessons(
      [gap('x', 'yellow'), gap('y', 'green'), gap('z', 'red')],
      target,
      catalog,
    );
    expect(out.map((g) => g.skill.slug)).toEqual(['z', 'x']);
  });

  it('leaves out same-company mentors below the target level', () => {
    const catalog: MentorCatalog = {
      version: 1,
      users: [user('junior', '61', ['x']), user('senior', '64', ['x'])],
    };
    const [g] = matchMentorLessons([gap('x')], target, catalog);
    expect(g!.matches.map((m) => m.mentor.id)).toEqual(['senior']);
  });

  it('prefers the target company and mentors closest to the target level', () => {
    const catalog: MentorCatalog = {
      version: 1,
      users: [
        user('other', '70', ['x'], 'amazon'),
        user('far', '65', ['x']),
        user('near', '63', ['x']),
      ],
    };
    const [g] = matchMentorLessons([gap('x')], target, catalog);
    expect(g!.matches.map((m) => m.mentor.id)).toEqual(['near', 'far', 'other']);
  });

  it('skips learners with no published courses', () => {
    const learner: UserProfile = { ...user('learner', '63', []), courses: [] };
    const catalog: MentorCatalog = { version: 1, users: [learner, user('m', '63', ['x'])] };
    expect(mentorsIn(catalog).map((u) => u.id)).toEqual(['m']);
  });

  it('matches by skill name when the slug differs', () => {
    const catalog: MentorCatalog = { version: 1, users: [user('a', '63', ['system-design'])] };
    const [g] = matchMentorLessons(
      [{ slug: 'sd', name: 'System Design', rating: 'red' }],
      target,
      catalog,
    );
    expect(g!.matches).toHaveLength(1);
  });

  it('covers every gap in the demo promotion with the seeded mentors', () => {
    const out = matchMentorLessons(
      demoGaps.skills as GapSkill[],
      demoGaps.target,
      defaultCatalog as MentorCatalog,
    );
    expect(out.length).toBeGreaterThan(0);
    for (const g of out) expect(g.matches.length, g.skill.slug).toBeGreaterThan(0);
  });
});

describe('resolveGaps', () => {
  const demo = demoGaps as GapListLike;
  const saved: GapListLike = {
    target: { company: 'microsoft', field: 'software-engineering', level: '63' },
    skills: [gap('a', 'yellow'), gap('b', 'red'), gap('c', 'green')],
  };

  it('uses the demo list with no query and nothing saved', () => {
    expect(resolveGaps({}, null, demo).source).toBe('demo');
  });

  it('uses the saved list when there is no query', () => {
    const r = resolveGaps({}, saved, demo);
    expect(r.source).toBe('saved');
    expect(r.list.skills).toHaveLength(3);
  });

  it('narrows the saved list to ?skills, in query order', () => {
    const r = resolveGaps({ skills: 'b,a' }, saved, demo);
    expect(r.list.skills.map((s) => s.slug)).toEqual(['b', 'a']);
    expect(r.list.skills[1]!.rating).toBe('yellow');
    expect(r.list.target.level).toBe('63');
  });

  it('shows bare slugs as gaps when nothing is saved, with query target', () => {
    const r = resolveGaps(
      { skills: 'system-design', company: 'microsoft', level: '63' },
      null,
      demo,
    );
    expect(r.list.skills[0]).toMatchObject({
      slug: 'system-design',
      name: 'System design',
      rating: 'red',
    });
    expect(r.list.target).toMatchObject({ company: 'microsoft', level: '63' });
  });
});

describe('seeded Google mentors', () => {
  it('cover the Google-only L5 skills with Google mentors at L5 or above', () => {
    const skills = ['code-readability', 'large-scale-systems', 'googleyness'].map((s) => gap(s));
    const out = matchMentorLessons(
      skills,
      { company: 'google', level: 'L5' },
      defaultCatalog as MentorCatalog,
    );
    for (const g of out) {
      expect(g.matches.length, g.skill.slug).toBeGreaterThan(0);
      expect(g.matches[0]!.mentor.company).toBe('google');
    }
  });
});
