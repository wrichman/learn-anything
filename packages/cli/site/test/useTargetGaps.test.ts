import { describe, it, expect } from 'vitest';
import {
  bandOf,
  buildGapList,
  catalog,
  rateSkill,
  requiredSkills,
  searchFields,
  targetCompanies,
} from '@/composables/useTargetGaps';
import careerLevels from '@/data/career-levels.default.json';
import type { CareerCompany } from '@/composables/useCareerLevels';

const TARGET = {
  company: 'microsoft',
  field: 'software-engineering',
  level: '63',
  title: 'Microsoft Senior SDE (63)',
};

describe('target skills catalog', () => {
  it('maps every career-levels level to a band', () => {
    for (const c of careerLevels.companies) {
      for (const l of c.levels) expect(bandOf(c.slug, l.code), `${c.slug} ${l.code}`).toBeTruthy();
    }
  });

  it('adds Google from the fallback ladder and rates its targets', () => {
    const companies = targetCompanies(careerLevels.companies as CareerCompany[]);
    const google = companies.find((c) => c.slug === 'google');
    expect(google?.levels.map((l) => l.code)).toContain('L5');
    for (const l of google!.levels) expect(bandOf('google', l.code)).toBeTruthy();
    const senior = requiredSkills('google', 'software-engineering', 'L5').map((s) => s.slug);
    expect(senior).toContain('system-design');
    expect(senior).toContain('large-scale-systems');
    // A ladder from career-levels.json wins over the fallback.
    const fromCareer = { slug: 'google', name: 'Google (project)', levels: [] };
    expect(targetCompanies([fromCareer]).find((c) => c.slug === 'google')?.name).toBe(
      'Google (project)',
    );
  });

  it('uses unique skill slugs within each field', () => {
    for (const f of catalog.fields) {
      const slugs = f.skills.map((s) => s.slug);
      expect(new Set(slugs).size).toBe(slugs.length);
    }
  });

  it('requires more skills at higher levels and adds company skills', () => {
    const sde2 = requiredSkills('microsoft', 'software-engineering', '61');
    const senior = requiredSkills('microsoft', 'software-engineering', '63');
    expect(senior.length).toBeGreaterThan(sde2.length);
    expect(senior.map((s) => s.slug)).toContain('system-design');
    expect(sde2.map((s) => s.slug)).not.toContain('system-design');
    expect(senior.map((s) => s.slug)).toContain('azure-platform');
    expect(requiredSkills('amazon', 'software-engineering', 'L5').map((s) => s.slug)).toContain(
      'leadership-principles',
    );
  });

  it('finds job functions by alias', () => {
    expect(searchFields('sde').map((f) => f.slug)).toEqual(['software-engineering']);
    expect(searchFields('product manager').map((f) => f.slug)).toContain('product-management');
    expect(searchFields('')).toHaveLength(catalog.fields.length);
  });
});

describe('gap rating', () => {
  const skill = requiredSkills('microsoft', 'software-engineering', '63').find(
    (s) => s.slug === 'testing',
  )!;

  it('rates green on two keywords, yellow on one, red on none', () => {
    expect(rateSkill(skill, 'Wrote unit tests with Jest').rating).toBe('green');
    expect(rateSkill(skill, 'Practiced TDD').rating).toBe('yellow');
    expect(rateSkill(skill, 'Built dashboards').rating).toBe('red');
    expect(rateSkill(skill, '').rating).toBe('red');
  });

  it('builds a sorted gap list with counts', () => {
    const list = buildGapList(
      TARGET,
      'Built a production service in C#. Wrote unit tests with Jest.',
      {
        company: 'microsoft',
        level: '61',
      },
    );
    expect(list.version).toBe(1);
    expect(list.current).toEqual({ company: 'microsoft', level: '61' });
    const { green, yellow, red } = list.counts;
    expect(green + yellow + red).toBe(list.skills.length);
    const order = { red: 0, yellow: 1, green: 2 };
    for (let i = 1; i < list.skills.length; i++) {
      expect(order[list.skills[i].rating]).toBeGreaterThanOrEqual(order[list.skills[i - 1].rating]);
    }
    expect(list.skills.find((s) => s.slug === 'testing')?.rating).toBe('green');
    expect(list.ratedFrom).toBe('resume');
  });
});
