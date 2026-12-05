/**
 * Level placement: read a resume's plain text and place the learner on a career
 * ladder (e.g. "Microsoft 60, SDE"). Pure and deterministic, so it runs in the
 * browser with no sign-in or API key and gives the same answer every time.
 *
 * How it works:
 *  1. Split the text into lines and find the experience entries (lines with a
 *     date range such as "Jul 2023 – Present").
 *  2. The most recent entry is the current role: its title and employer.
 *  3. Years of experience = the union of work date ranges (education excluded).
 *  4. The title gives a seniority band (intern, entry, mid, senior, staff, …);
 *     a generic title ("Software Engineer") falls back to years.
 *  5. The band maps onto each company's ladder; years pick the step inside a
 *     band where a ladder has two levels per title (Microsoft 59/60, 61/62, …).
 */
import type { CareerCompany, CareerLevelsData } from '@/composables/useCareerLevels';
import { rubricFor, SIGNALS, type CompanyRubric } from '@/data/levelRubrics';

/* ------------------------------------------------------------------ */
/*  Public types: the interface other steps (target + gaps) read       */
/* ------------------------------------------------------------------ */

/**
 * Seniority band on a scale shared by every ladder.
 * 0 intern · 1 entry · 2 mid · 3 senior · 4 staff · 5 principal · 6 distinguished
 */
export type Band = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const BAND_NAMES: Record<Band, string> = {
  0: 'Intern',
  1: 'Entry level',
  2: 'Mid level',
  3: 'Senior',
  4: 'Staff',
  5: 'Principal',
  6: 'Distinguished',
};

export interface LadderPosition {
  /** Career-levels company slug, e.g. "microsoft". */
  company: string;
  companyName: string;
  /** Level code on that ladder, e.g. "60" or "L5". */
  levelCode: string;
  /** Display title, e.g. "SDE" or "SDE II". Falls back to the nearest titled level below. */
  levelTitle: string;
}

export type Confidence = 'high' | 'medium' | 'low';

export interface LevelPlacement extends LadderPosition {
  version: 1;
  band: Band;
  bandName: string;
  /** Years of professional experience, one decimal. */
  years: number;
  /** Current (most recent) role as written on the resume. */
  currentTitle: string | null;
  currentEmployer: string | null;
  confidence: Confidence;
  /** Short human-readable reasons, shown on the "Your level" screen. */
  evidence: string[];
  /**
   * The resume checked against the company's level definitions: each level's
   * criteria, met or not, with the resume line that shows it. Null when the
   * ladder has no definitions yet.
   */
  rubric: RubricResult | null;
  /** The same band on every other ladder. */
  equivalents: LadderPosition[];
  /** Where it came from: an uploaded resume, the sample, or the learner's own correction. */
  source: 'resume' | 'sample' | 'manual';
  created: string;
}

export interface CriterionResult {
  text: string;
  met: boolean;
  /** The resume bullet that shows it, trimmed. */
  evidence?: string;
}

export interface LevelCheck {
  code: string;
  title: string;
  minYears: number;
  yearsMet: boolean;
  criteria: CriterionResult[];
  metCount: number;
  /** Years met and at least 60% of the criteria met. */
  reached: boolean;
}

export interface RubricResult {
  company: string;
  sources: CompanyRubric['sources'];
  levels: LevelCheck[];
  /** Highest level whose definition the resume meets. */
  reachedCode: string;
  /** The first level above the placement: what the next promotion asks for. */
  nextCode: string | null;
}

/** The shape the target-and-gaps step reads: { company: slug, level: code }. */
export interface CurrentLevel {
  company: string;
  level: string;
}

export interface PlaceOptions {
  /** Ladder used when the employer isn't on any ladder. Default "microsoft". */
  defaultCompany?: string;
  /** "Present" resolves to this date. Default: now. */
  now?: Date;
  source?: LevelPlacement['source'];
}

/* ------------------------------------------------------------------ */
/*  Band → ladder mapping                                              */
/* ------------------------------------------------------------------ */

/**
 * For each known ladder, the level codes in each band (lowest first). When a
 * band holds two codes, years of experience pick between them.
 * Ladders not listed here are mapped by position (see bandLevelsFor).
 */
const BAND_LEVELS: Record<string, Partial<Record<Band, string[]>>> = {
  microsoft: {
    0: ['59'],
    1: ['59', '60'],
    2: ['61', '62'],
    3: ['63', '64'],
    4: ['65', '66', '67'],
    5: ['68', '69'],
    6: ['70', '80'],
  },
  amazon: {
    0: ['L4'],
    1: ['L4'],
    2: ['L5'],
    3: ['L6'],
    4: ['L7'],
    5: ['L8'],
    6: ['L10'],
  },
  google: {
    0: ['L3'],
    1: ['L3'],
    2: ['L4'],
    3: ['L5'],
    4: ['L6', 'L7'],
    5: ['L8'],
    6: ['L9', 'L10'],
  },
  shopify: {
    0: ['L4'],
    1: ['L4'],
    2: ['L5'],
    3: ['L6'],
    4: ['L7', 'L8'],
    5: ['L9'],
    6: ['L10'],
  },
};

/** Typical years of experience at which each band starts, used for the step within a band. */
const BAND_START_YEARS: Record<Band, number> = { 0: 0, 1: 0, 2: 2.5, 3: 5, 4: 9, 5: 13, 6: 18 };
const BAND_END_YEARS: Record<Band, number> = { 0: 0.5, 1: 2.5, 2: 5, 3: 9, 4: 13, 5: 18, 6: 30 };

function bandFromYears(years: number): Band {
  if (years < 0.5) return 0;
  if (years < 2.5) return 1;
  if (years < 5) return 2;
  if (years < 9) return 3;
  if (years < 13) return 4;
  if (years < 18) return 5;
  return 6;
}

function bandLevelsFor(company: CareerCompany, band: Band): string[] {
  const known = BAND_LEVELS[company.slug]?.[band];
  const codes = new Set(company.levels.map((l) => l.code));
  if (known && known.some((c) => codes.has(c))) return known.filter((c) => codes.has(c));
  // Unknown ladder: spread its levels evenly over bands 1–6 (interns share band 1's level).
  const n = company.levels.length;
  if (n === 0) return [];
  const b = Math.max(1, band);
  const i = Math.min(n - 1, Math.floor(((b - 1) / 6) * n));
  return [company.levels[i].code];
}

/** Display title for a level; blank titles borrow the nearest titled level below ("SDE (60)"). */
export function levelDisplayTitle(company: CareerCompany, code: string): string {
  const idx = company.levels.findIndex((l) => l.code === code);
  if (idx < 0) return code;
  const own = company.levels[idx].title?.trim();
  if (own) return own;
  for (let i = idx - 1; i >= 0; i--) {
    const t = company.levels[i].title?.trim();
    if (t) return t;
  }
  return '';
}

function positionOn(company: CareerCompany, band: Band, years: number): LadderPosition | null {
  const codes = bandLevelsFor(company, band);
  if (codes.length === 0) return null;
  let code = codes[0];
  if (codes.length > 1 && band !== 0) {
    const start = BAND_START_YEARS[band];
    const end = BAND_END_YEARS[band];
    const frac = Math.min(0.999, Math.max(0, (years - start) / (end - start)));
    code = codes[Math.floor(frac * codes.length)];
  }
  return {
    company: company.slug,
    companyName: company.name,
    levelCode: code,
    levelTitle: levelDisplayTitle(company, code),
  };
}

/** Band for a given ladder position (used when the learner corrects their level). */
export function bandOf(company: CareerCompany, code: string): Band {
  for (const b of [1, 2, 3, 4, 5, 6] as Band[]) {
    if (bandLevelsFor(company, b).includes(code)) return b;
  }
  return 1;
}

/* ------------------------------------------------------------------ */
/*  Resume parsing                                                     */
/* ------------------------------------------------------------------ */

const MONTHS: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  sept: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

const MONTH_RE = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?';
const DATE_RE = `(?:${MONTH_RE}\\s*,?\\s*\\d{4}|\\d{1,2}\\s*/\\s*\\d{4}|\\d{4})`;
const RANGE_RE = new RegExp(
  `(${DATE_RE})\\s*(?:-|–|—|to|until)\\s*(${DATE_RE}|present|current|now|today|ongoing)`,
  'i',
);

/** Month index since year 0, for easy subtraction. */
function parseDate(raw: string, now: Date, isEnd: boolean): number | null {
  const s = raw.trim().toLowerCase();
  if (/^(present|current|now|today|ongoing)$/.test(s))
    return now.getFullYear() * 12 + now.getMonth();
  let m = s.match(new RegExp(`^(${MONTH_RE})\\s*,?\\s*(\\d{4})$`));
  if (m) {
    const mon = MONTHS[m[1].replace('.', '').slice(0, m[1].startsWith('sept') ? 4 : 3)] ?? 0;
    return Number(m[2]) * 12 + mon;
  }
  m = s.match(/^(\d{1,2})\s*\/\s*(\d{4})$/);
  if (m) return Number(m[2]) * 12 + Math.min(11, Math.max(0, Number(m[1]) - 1));
  m = s.match(/^(\d{4})$/);
  // A bare year: start of year for a start date, middle of year for an end date.
  if (m) return Number(m[1]) * 12 + (isEnd ? 6 : 0);
  return null;
}

interface Line {
  text: string;
  /** Started with a bullet glyph (•, -, *, …). */
  bullet: boolean;
}

interface Entry {
  /** Index of the line with the date range. */
  line: number;
  start: number;
  end: number;
  isCurrent: boolean;
  /** Heading text: the dated line minus the date, then the lines next to it that aren't bullets. */
  context: string[];
  /** The entry's bullet points, wrapped lines joined. */
  bullets: string[];
  isEducation: boolean;
  isInternship: boolean;
}

const EDUCATION_RE =
  /\b(university|college|school|institute|b\.?s\.?c?|b\.?a\.?|m\.?s\.?c?|bachelor|master|ph\.?d|degree|gpa|coursework)\b/i;
const SECTION_RE =
  /^\s*(experience|work experience|professional experience|employment|work history|education|skills|technical skills|projects|certifications|awards|publications|summary|profile|about|interests|languages|volunteer\w*|leadership)\s*:?\s*$/i;
const EXPERIENCE_SECTION_RE = /experience|employment|work history/i;
const BULLET_RE = /^\s*[•▪●◦·‣∙*–-]\s+/;

function splitLines(text: string): Line[] {
  return text
    .replace(/\r/g, '')
    .split('\n')
    .map((raw) => ({
      bullet: BULLET_RE.test(raw),
      text: raw
        .replace(BULLET_RE, '')
        .replace(/[•▪●◦]\s*/g, '')
        .replace(/\s+/g, ' ')
        .replace(/\s+([,.;:)])/g, '$1')
        .trim(),
    }))
    .filter((l) => l.text.length > 0);
}

function findEntries(lines: Line[], now: Date): Entry[] {
  // Track which resume section each line is in.
  const sectionOf: string[] = [];
  let section = '';
  for (const line of lines) {
    const m = line.text.match(SECTION_RE);
    if (m) section = m[1].toLowerCase();
    sectionOf.push(section);
  }

  const entries: Entry[] = [];
  lines.forEach((line, i) => {
    const m = line.bullet ? null : line.text.match(RANGE_RE);
    if (!m) return;
    const start = parseDate(m[1], now, false);
    const end = parseDate(m[2], now, true);
    if (start === null || end === null || end < start) return;
    const isCurrent = /present|current|now|today|ongoing/i.test(m[2]);
    const rest = line.text
      .replace(m[0], '')
      .replace(/[|,–—-]\s*$/, '')
      .trim();
    const heading = (l: Line | undefined) =>
      l && !l.bullet && !RANGE_RE.test(l.text) && !SECTION_RE.test(l.text) ? l.text : '';
    // The line above is only a heading (say, the employer) if it's short: otherwise it's a wrapped bullet.
    const above = heading(lines[i - 1]);
    const context = [rest, heading(lines[i + 1]), above.length <= 50 ? above : ''].filter(Boolean);
    const sec = sectionOf[i];
    const head = context.slice(0, 2).join(' ');
    const isEducation =
      sec === 'education' || (!EXPERIENCE_SECTION_RE.test(sec) && EDUCATION_RE.test(head));
    const isInternship = /\b(intern|internship|co-?op)\b/i.test(head);
    entries.push({
      line: i,
      start,
      end,
      isCurrent,
      context,
      bullets: [],
      isEducation,
      isInternship,
    });
  });

  // Bullets: from each entry's heading to the next entry or section; wrapped lines join the bullet above.
  entries.forEach((e, k) => {
    const stop = entries[k + 1]?.line ?? lines.length;
    let cur: string | null = null;
    for (let i = e.line + 1; i < stop; i++) {
      const l = lines[i];
      if (SECTION_RE.test(l.text)) break;
      if (l.bullet) {
        if (cur) e.bullets.push(cur);
        cur = l.text;
      } else if (cur) {
        cur += ' ' + l.text;
      }
    }
    if (cur) e.bullets.push(cur);
    // A heading line just above the next entry (its employer) can glue onto our last bullet: trim it.
    const next = entries[k + 1];
    if (next && e.bullets.length > 0) {
      const last = e.bullets[e.bullets.length - 1];
      const tail = next.context.slice(1).find((c) => last.endsWith(' ' + c));
      if (tail) e.bullets[e.bullets.length - 1] = last.slice(0, -tail.length - 1);
    }
  });
  return entries;
}

/** Union of month ranges, in years. Internships count for a quarter. */
function totalYears(entries: Entry[]): number {
  const full = mergeRanges(entries.filter((e) => !e.isInternship));
  const intern = mergeRanges(entries.filter((e) => e.isInternship));
  return Math.round(((full + intern * 0.25) / 12) * 10) / 10;
}

function mergeRanges(entries: Entry[]): number {
  const ranges = entries.map((e) => [e.start, e.end] as const).sort((a, b) => a[0] - b[0]);
  let months = 0;
  let curStart = -1;
  let curEnd = -1;
  for (const [s, e] of ranges) {
    if (s > curEnd) {
      if (curEnd >= 0) months += curEnd - curStart;
      curStart = s;
      curEnd = e;
    } else curEnd = Math.max(curEnd, e);
  }
  if (curEnd >= 0) months += curEnd - curStart;
  return months;
}

/* ------------------------------------------------------------------ */
/*  Titles                                                             */
/* ------------------------------------------------------------------ */

const ROLE_WORDS =
  /\b(engineer|developer|sde|swe|programmer|architect|scientist|intern|fellow|lead|manager|analyst|consultant|designer)\b/i;

interface TitleBand {
  band: Band | null;
  /** True when the title alone says the band (e.g. "Senior"); false for a generic title. */
  explicit: boolean;
  /** A level code written on the resume, e.g. "L5" or "Level 61". */
  code?: string;
  /** Why, when a company's own title naming decided it. */
  note?: string;
}

/** Ordered: the first match wins, so more specific patterns come first. */
const TITLE_RULES: Array<[RegExp, Band]> = [
  [/\b(distinguished|technical fellow|fellow)\b/i, 6],
  [/\b(senior principal|partner)\b/i, 5],
  [/\bprincipal\b/i, 5],
  [/\b(senior staff|staff)\b/i, 4],
  [/\b(intern|internship|co-?op)\b/i, 0],
  [/\b(sde|swe|engineer|developer)\s*(iii|3)\b/i, 3],
  [/\b(senior|sr\.?|lead|tech lead)\b/i, 3],
  [/\b(sde|swe|engineer|developer|programmer)\s*(ii|2)\b/i, 2],
  [/\b(sde|swe|engineer|developer|programmer)\s*(i|1)\b/i, 1],
  [/\b(junior|jr\.?|associate|entry[- ]level|new grad|graduate)\b/i, 1],
];

/**
 * Companies number their titles differently: Google's "Software Engineer II" is
 * entry level (L3), and Microsoft's plain "Software Engineer" is 59–60. These run
 * first when the employer is that company.
 */
const COMPANY_TITLE_RULES: Record<string, Array<[RegExp, Band, string]>> = {
  google: [
    [/\b(intern|internship)\b/i, 0, ''],
    [/\bsoftware engineer\s*(iii|3)\b/i, 2, 'At Google, Software Engineer III is L4'],
    [/\bsoftware engineer\s*(ii|2)\b/i, 1, 'At Google, Software Engineer II is L3'],
    [/\bsenior staff\b/i, 4, ''],
    [/\bstaff\b/i, 4, ''],
    [/\bsenior\b/i, 3, ''],
    [
      /^\s*software (engineer|developer)\s*$/i,
      1,
      'At Google, the plain Software Engineer title is L3',
    ],
  ],
  microsoft: [
    [/\b(intern|internship)\b/i, 0, ''],
    [/\bprincipal\b/i, 4, ''],
    [/\bsenior\b/i, 3, ''],
    [/\b(software engineer|sde)\s*(ii|2)\b/i, 2, ''],
    [
      /^\s*(software engineer|software development engineer|sde)\s*(i|1)?\s*$/i,
      1,
      'At Microsoft, the Software Engineer title is levels 59–60',
    ],
  ],
  amazon: [
    [/\b(intern|internship)\b/i, 0, ''],
    [/\bprincipal\b/i, 4, ''],
  ],
};

export function titleBand(title: string, company?: string): TitleBand {
  const code = title.match(/\b(L\d{1,2})\b/)?.[1] ?? title.match(/\blevel\s*(\d{2})\b/i)?.[1];
  for (const [re, band, note] of (company && COMPANY_TITLE_RULES[company]) || []) {
    if (re.test(title)) return { band, explicit: true, code, note: note || undefined };
  }
  for (const [re, band] of TITLE_RULES) {
    if (re.test(title)) return { band, explicit: true, code };
  }
  return { band: null, explicit: false, code };
}

/** Pick the title and employer out of an entry's heading lines. */
function titleAndEmployer(
  entry: Entry,
  companies: CareerCompany[],
): { title: string | null; employer: string | null; ladder: CareerCompany | null } {
  const head = entry.context.slice(0, 2);
  const joined = head.join(' | ');
  let ladder: CareerCompany | null = null;
  for (const c of companies) {
    const aliases = [
      c.name,
      c.slug,
      ...(c.slug === 'amazon' ? ['AWS', 'Amazon Web Services'] : []),
    ];
    if (aliases.some((a) => new RegExp(`\\b${escapeRe(a)}\\b`, 'i').test(joined))) {
      ladder = c;
      break;
    }
  }

  // Candidate fragments: split the heading on common separators (and wide gaps from PDFs).
  const parts = head
    .flatMap((l) => l.split(/\s+(?:\||@|at|—|–|-|,)\s+|\s*\|\s*|\s{3,}/i))
    .map((p) => p.trim())
    .filter((p) => p.length > 1 && p.length < 80);
  const title = parts.find((p) => ROLE_WORDS.test(p)) ?? null;

  let employer: string | null = ladder?.name ?? null;
  if (!employer) {
    const m = joined.match(/\b(?:at|@)\s+([A-Z][\w&.\- ]{1,40})/);
    employer = m
      ? m[1].trim()
      : (parts.find((p) => p !== title && !ROLE_WORDS.test(p) && !/\d{4}/.test(p)) ?? null);
  }
  return { title, employer, ladder };
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/* ------------------------------------------------------------------ */
/*  Level definitions                                                  */
/* ------------------------------------------------------------------ */

function shorten(s: string, max = 140): string {
  return s.length <= max ? s : s.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
}

/** Check every level of a company's definitions against the resume's bullets. */
export function checkRubric(
  rubric: CompanyRubric,
  bullets: string[],
  years: number,
): Omit<RubricResult, 'nextCode'> {
  const levels: LevelCheck[] = rubric.levels.map((lvl) => {
    const quoted = new Set<string>();
    const criteria = lvl.criteria.map((c) => {
      const hits = bullets.filter((b) => c.signals.some((s) => SIGNALS[s].test(b)));
      const met = hits.length >= (c.min ?? 1);
      // Quote a different bullet for each criterion where possible.
      const pick = hits.find((b) => !quoted.has(b)) ?? hits[0];
      if (met && pick) quoted.add(pick);
      return { text: c.text, met, evidence: met && pick ? shorten(pick) : undefined };
    });
    const metCount = criteria.filter((c) => c.met).length;
    // "2+ years OR equivalent experience": allow a little slack on years.
    const yearsMet = years >= lvl.minYears * 0.9;
    return {
      code: lvl.code,
      title: lvl.title,
      minYears: lvl.minYears,
      yearsMet,
      criteria,
      metCount,
      reached: yearsMet && metCount / Math.max(1, criteria.length) >= 0.6,
    };
  });
  // Levels are cumulative: stop at the first one not reached.
  let reachedCode = levels[0]?.code ?? '';
  for (const l of levels) {
    if (!l.reached) break;
    reachedCode = l.code;
  }
  return { company: rubric.company, sources: rubric.sources, levels, reachedCode };
}

/** The rubric level that covers a ladder code (the last rubric level at or below it). */
function rubricIndexFor(company: CareerCompany, rubric: CompanyRubric, code: string): number {
  const order = company.levels.map((l) => l.code);
  const at = order.indexOf(code);
  let idx = 0;
  rubric.levels.forEach((l, i) => {
    const li = order.indexOf(l.code);
    if (li >= 0 && li <= at) idx = i;
  });
  return idx;
}

function withNext(
  company: CareerCompany,
  rubric: CompanyRubric,
  checked: Omit<RubricResult, 'nextCode'>,
  placedCode: string,
): RubricResult {
  const i = rubricIndexFor(company, rubric, placedCode);
  return { ...checked, nextCode: rubric.levels[i + 1]?.code ?? null };
}

/* ------------------------------------------------------------------ */
/*  Main entry point                                                   */
/* ------------------------------------------------------------------ */

export function placeFromResume(
  text: string,
  ladders: CareerLevelsData,
  options: PlaceOptions = {},
): LevelPlacement {
  const now = options.now ?? new Date();
  const lines = splitLines(text);
  const entries = findEntries(lines, now);
  const work = entries.filter((e) => !e.isEducation);
  const companies = ladders.companies;
  const bullets = work.flatMap((e) => e.bullets);

  const years = totalYears(work);
  // Current role: an entry that runs to "present", else the one that ended last.
  const current =
    [...work].sort(
      (a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.end - a.end || b.start - a.start,
    )[0] ?? null;
  const role = current
    ? titleAndEmployer(current, companies)
    : { title: null, employer: null, ladder: null };

  const primary =
    role.ladder ??
    companies.find((c) => c.slug === (options.defaultCompany ?? 'microsoft')) ??
    companies[0];
  if (!primary) throw new Error('No career ladders to place on.');

  const evidence: string[] = [];
  const tb: TitleBand = role.title
    ? titleBand(role.title, role.ladder?.slug)
    : { band: null, explicit: false };
  const yearsBand = bandFromYears(years);
  const rubric = rubricFor(primary.slug);
  const checked = rubric ? checkRubric(rubric, bullets, years) : null;
  const rubricBand = rubric && checked ? bandOf(primary, checked.reachedCode) : null;

  let band: Band;
  let confidence: Confidence;
  let decidedBy: 'title' | 'definitions' | 'years';
  if (tb.band !== null) {
    // They hold this title now: trust it, and use the definitions to show progress to the next one.
    band = tb.band;
    decidedBy = 'title';
    const check = rubricBand !== null && bullets.length >= 2 ? rubricBand : yearsBand;
    confidence = Math.abs(band - check) <= 1 ? 'high' : 'medium';
  } else if (rubricBand !== null && bullets.length >= 2) {
    band = rubricBand;
    decidedBy = 'definitions';
    confidence = tb.band !== null && Math.abs(tb.band - band) <= 1 ? 'high' : 'medium';
  } else if (work.length > 0) {
    band = Math.max(1, yearsBand) as Band;
    decidedBy = 'years';
    confidence = role.title ? 'medium' : 'low';
  } else {
    band = 1;
    decidedBy = 'years';
    confidence = 'low';
  }
  // A current intern is still placed at entry level on the ladder.
  if (band === 0) band = 1;

  let pos = positionOn(primary, band, years);
  // A level code written on the resume for a ladder employer wins outright.
  if (tb.code && role.ladder) {
    const code = /^\d+$/.test(tb.code) ? tb.code : tb.code.toUpperCase();
    if (primary.levels.some((l) => l.code === code)) {
      pos = {
        company: primary.slug,
        companyName: primary.name,
        levelCode: code,
        levelTitle: levelDisplayTitle(primary, code),
      };
      band = bandOf(primary, code);
      confidence = 'high';
      evidence.push(`Level ${code} is written on the resume`);
    }
  }
  if (!pos) throw new Error(`The ${primary.name} ladder has no levels.`);

  if (role.title) {
    evidence.push(
      `Current role: ${role.title}${role.employer ? ` at ${role.employer}` : ''}${current?.isCurrent ? ' (present)' : ''}`,
    );
  }
  if (work.length > 0) {
    const first = Math.min(...work.map((e) => e.start));
    const interns = work.filter((e) => e.isInternship).length;
    evidence.push(
      `${years} years of experience across ${work.length} role${work.length === 1 ? '' : 's'} since ${Math.floor(first / 12)}` +
        (interns > 0 ? ` (internships count for a quarter)` : ''),
    );
  } else {
    evidence.push('No dated work history found, so this is a starting guess');
  }
  if (decidedBy === 'title') {
    evidence.push(tb.note ?? `Title reads as ${BAND_NAMES[band].toLowerCase()}`);
  } else if (decidedBy === 'definitions' && rubric && checked) {
    const lvl = checked.levels.find((l) => l.code === checked.reachedCode);
    evidence.push(
      `Your experience meets ${primary.name}'s definition of ${lvl?.title ?? checked.reachedCode}`,
    );
  } else if (role.title) {
    evidence.push(`"${role.title}" doesn't name a level, so years of experience decided it`);
  }
  if (!role.ladder) {
    evidence.push(
      role.employer
        ? `${role.employer} isn't on a ladder yet, so this uses ${primary.name}'s ladder`
        : `Shown on ${primary.name}'s ladder`,
    );
  }

  const equivalents = companies
    .filter((c) => c.slug !== primary.slug)
    .map((c) => positionOn(c, band, years))
    .filter((p): p is LadderPosition => p !== null);

  return {
    version: 1,
    ...pos,
    band,
    bandName: BAND_NAMES[band],
    years,
    currentTitle: role.title,
    currentEmployer: role.employer,
    confidence,
    evidence,
    rubric: rubric && checked ? withNext(primary, rubric, checked, pos.levelCode) : null,
    equivalents,
    source: options.source ?? 'resume',
    created: now.toISOString(),
  };
}

/** The resume's work bullets (education left out), for checking level definitions. */
export function resumeBullets(text: string, now = new Date()): string[] {
  return findEntries(splitLines(text), now)
    .filter((e) => !e.isEducation)
    .flatMap((e) => e.bullets);
}

/** Check a company's level definitions for someone at `levelCode` on its ladder. */
export function rubricOn(
  company: CareerCompany,
  bullets: string[],
  years: number,
  levelCode: string,
): RubricResult | null {
  const rubric = rubricFor(company.slug);
  return rubric ? withNext(company, rubric, checkRubric(rubric, bullets, years), levelCode) : null;
}

/**
 * Re-place on a level the learner picked by hand, keeping the resume facts.
 * Pass the resume text again to re-check the new company's level definitions.
 */
export function correctPlacement(
  prev: LevelPlacement,
  ladders: CareerLevelsData,
  companySlug: string,
  levelCode: string,
  resumeText?: string,
): LevelPlacement {
  const company = ladders.companies.find((c) => c.slug === companySlug);
  if (!company) return prev;
  const band = bandOf(company, levelCode);
  const rubric = rubricFor(company.slug);
  let rubricResult: RubricResult | null = null;
  if (rubric) {
    if (resumeText !== undefined) {
      const bullets = resumeBullets(resumeText, new Date(prev.created));
      rubricResult = rubricOn(company, bullets, prev.years, levelCode);
    } else if (prev.rubric?.company === company.slug) {
      rubricResult = withNext(company, rubric, prev.rubric, levelCode);
    }
  }
  return {
    ...prev,
    company: company.slug,
    companyName: company.name,
    levelCode,
    levelTitle: levelDisplayTitle(company, levelCode),
    band,
    bandName: BAND_NAMES[band],
    confidence: 'high',
    evidence: [
      `You set this level yourself`,
      ...prev.evidence.filter((e) => !e.startsWith('You set')),
    ],
    rubric: rubricResult,
    equivalents: ladders.companies
      .filter((c) => c.slug !== company.slug)
      .map((c) => positionOn(c, band, prev.years))
      .filter((p): p is LadderPosition => p !== null),
    source: 'manual',
    created: new Date().toISOString(),
  };
}
