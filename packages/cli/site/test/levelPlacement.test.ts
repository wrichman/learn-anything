import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ladders from '@/data/career-levels.default.json';
import type { CareerLevelsData } from '@/composables/useCareerLevels';
import { placeFromResume, correctPlacement, titleBand } from '@/utils/levelPlacement';

const data = ladders as CareerLevelsData;
const NOW = new Date('2026-12-05T12:00:00Z');
const sample = readFileSync(
  fileURLToPath(new URL('../src/data/sample-resume.txt', import.meta.url)),
  'utf8',
);

const place = (text: string) => placeFromResume(text, data, { now: NOW });

describe('placeFromResume', () => {
  it('places the bundled sample resume on Microsoft entry level', () => {
    const p = place(sample);
    expect(p.company).toBe('microsoft');
    expect(p.levelCode).toBe('60');
    expect(p.levelTitle).toBe('SDE');
    expect(p.band).toBe(1);
    expect(p.currentTitle).toBe('Software Engineer');
    expect(p.currentEmployer).toBe('Microsoft');
    expect(p.years).toBeGreaterThan(2);
    expect(p.years).toBeLessThan(2.6);
    expect(p.equivalents.map((e) => `${e.company}:${e.levelCode}`).sort()).toEqual([
      'amazon:L4',
      'google:L3',
      'shopify:L4',
    ]);
  });

  it('reads an explicit title over years', () => {
    const p = place(`EXPERIENCE
Senior Software Engineer at Amazon — Jan 2019 - Present
Software Engineer, Startup Inc, 2016 – 2018`);
    expect(p.company).toBe('amazon');
    expect(p.levelCode).toBe('L6');
    expect(p.confidence).toBe('high');
  });

  it('maps SDE II at Microsoft to 61 or 62', () => {
    const p = place(`Experience
SDE II · Microsoft · 03/2022 - present
SDE · Microsoft · 06/2020 - 03/2022`);
    expect(['61', '62']).toContain(p.levelCode);
    expect(p.levelTitle).toBe('SDE II');
  });

  it('uses a level code written on the resume', () => {
    const p = place(`Work Experience
Software Engineer (L5), Shopify, Feb 2021 – Present`);
    expect(p.company).toBe('shopify');
    expect(p.levelCode).toBe('L5');
  });

  it('falls back to Microsoft for an employer with no ladder, with years deciding', () => {
    const p = place(`EXPERIENCE
Software Developer | Acme Corp | Jan 2021 – Present`);
    expect(p.company).toBe('microsoft');
    expect(p.band).toBe(3);
    expect(p.evidence.join(' ')).toMatch(/isn't on a ladder/);
  });

  it('does not count education as experience', () => {
    const p = place(`EDUCATION
MIT, B.S. Computer Science, 2010 – 2014
EXPERIENCE
Software Engineer, Amazon, Jan 2026 – Present`);
    expect(p.years).toBeLessThan(1.5);
    expect(p.levelCode).toBe('L4');
  });

  it('still answers with no dates at all', () => {
    const p = place('Jane Doe\nI like computers.');
    expect(p.confidence).toBe('low');
    expect(p.company).toBe('microsoft');
  });

  it('lets the learner correct the level', () => {
    const p = correctPlacement(place(sample), data, 'microsoft', '61');
    expect(p.levelCode).toBe('61');
    expect(p.band).toBe(2);
    expect(p.source).toBe('manual');
    expect(p.equivalents.find((e) => e.company === 'amazon')?.levelCode).toBe('L5');
  });
});

const BULLETED = `Work Experience
Software Engineer   Jan 2023 – Present
Northwind Traders   Remote
•   Rewrote the billing service end to end, cutting $1.2M in yearly infrastructure costs
•   Designed the new event pipeline and wrote the design doc, processing 3 million events a day
•   Primary on-call for the payments service; reduced incidents by 40%
•   Mentored 2 new engineers through onboarding
Software Engineer Intern   May 2022 – Aug 2022
Contoso   Toronto, ON
•   Built an internal admin page in React
Education
B.S. Computer Science   Sep 2018 – Jun 2022`;

describe('level definitions', () => {
  it('uses the company definitions when the employer is not on a ladder', () => {
    const p = place(BULLETED);
    expect(p.company).toBe('microsoft');
    // ~3.9 years and every SDE II behaviour → Software Engineer II (61/62).
    expect(['61', '62']).toContain(p.levelCode);
    expect(p.evidence.join(' ')).toMatch(/definition of Software Engineer II/);
    expect(p.rubric?.reachedCode).toBe('61');
    expect(p.rubric?.nextCode).toBe('63');
  });

  it('quotes a resume bullet for each criterion it finds', () => {
    const p = place(BULLETED);
    const sde2 = p.rubric!.levels.find((l) => l.code === '61')!;
    expect(sde2.criteria.every((c) => c.met)).toBe(true);
    expect(sde2.criteria.find((c) => c.text.startsWith('Begins mentoring'))?.evidence).toMatch(
      /Mentored 2 new engineers/,
    );
    // Wrapped PDF lines don't leak the next job's employer into a bullet.
    expect(p.rubric!.levels[0].criteria.some((c) => c.evidence?.includes('Contoso'))).toBe(false);
  });

  it('keeps a current Microsoft title, and shows progress toward the next level', () => {
    const text = BULLETED.replace('Northwind Traders', 'Microsoft').replace('Jan 2023', 'Aug 2025');
    const p = place(text);
    expect(p.levelTitle).toBe('SDE');
    const next = p.rubric!.levels.find((l) => l.code === p.rubric!.nextCode)!;
    expect(next.code).toBe('61');
    expect(next.yearsMet).toBe(false);
    expect(next.metCount).toBe(next.criteria.length);
  });

  it("reads Google's title numbering", () => {
    const p = place(`Experience
Software Engineer III, Google, Mar 2022 – Present`);
    expect(p.company).toBe('google');
    expect(p.levelCode).toBe('L4');
    expect(titleBand('Software Engineer II', 'google').band).toBe(1);
  });

  it('re-checks definitions on another ladder when corrected', () => {
    const p = correctPlacement(place(BULLETED), data, 'amazon', 'L5', BULLETED);
    expect(p.rubric?.company).toBe('amazon');
    expect(p.rubric?.nextCode).toBe('L6');
  });
});

describe('titleBand', () => {
  it.each([
    ['Software Engineering Intern', 0],
    ['Software Engineer II', 2],
    ['Sr. Software Engineer', 3],
    ['Staff Engineer', 4],
    ['Principal SDE', 5],
    ['Software Engineer', null],
  ])('%s → %s', (title, band) => {
    expect(titleBand(title).band).toBe(band);
  });
});
