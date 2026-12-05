import { describe, expect, it } from 'vitest';
import {
  extractLinkedIn,
  isValidLinkedIn,
  resumeName,
  shortLinkedIn,
} from '../src/composables/useOnboarding';
import { defaultTarget, levelOptions } from '../src/composables/useOnboardingTarget';
import career from '../src/data/career-levels.default.json';
import type { CareerCompany } from '../src/composables/useCareerLevels';

describe('extractLinkedIn', () => {
  it('finds a bare link on a resume contact line', () => {
    expect(extractLinkedIn('Jane Doe\nSeattle · jane@x.com · linkedin.com/in/jane-doe-1\n')).toBe(
      'https://www.linkedin.com/in/jane-doe-1',
    );
  });
  it('normalises full and country-subdomain links', () => {
    expect(extractLinkedIn('https://ca.linkedin.com/in/ahmet/')).toBe(
      'https://www.linkedin.com/in/ahmet',
    );
    expect(extractLinkedIn('see https://www.linkedin.com/in/x_y')).toBe(
      'https://www.linkedin.com/in/x_y',
    );
  });
  it('returns null without a profile link', () => {
    expect(extractLinkedIn('linkedin.com/company/microsoft and github.com/me')).toBeNull();
  });
});

describe('helpers', () => {
  it('validates and shortens links', () => {
    expect(isValidLinkedIn('linkedin.com/in/ab')).toBe(true);
    expect(isValidLinkedIn('linkedin.com/')).toBe(false);
    expect(shortLinkedIn('https://www.linkedin.com/in/jane/')).toBe('linkedin.com/in/jane');
  });
  it('reads a name from the first line only when it looks like one', () => {
    expect(resumeName('\n  Jordan Rivera\nSeattle')).toBe('Jordan Rivera');
    expect(resumeName('jordan@example.com | 555')).toBeNull();
  });
});

describe('target levels', () => {
  const ms = (career as { companies: CareerCompany[] }).companies.find(
    (c) => c.slug === 'microsoft',
  )!;
  it('defaults to the next titled level above the current one', () => {
    expect(defaultTarget(ms, 'microsoft', '61')).toBe('63');
    expect(defaultTarget(ms, 'microsoft', '60')).toBe('61');
  });
  it('offers titled levels plus the current untitled one', () => {
    const codes = levelOptions(ms, 'microsoft', '60').map((l) => l.code);
    expect(codes).toContain('60');
    expect(codes).not.toContain('62');
  });
});
