import { computed, ref, type Ref } from 'vue';
import catalogJson from '@/data/target-skills.default.json';
import type { CareerCompany } from './useCareerLevels';
import type { MatchRating } from './topicDataTypes';

/* ------------------------------------------------------------------ */
/*  Catalog (src/data/target-skills.default.json)                      */
/* ------------------------------------------------------------------ */

export type Band = 'entry' | 'mid' | 'senior' | 'staff' | 'principal';
export type Importance = 'core' | 'nice';

export interface CatalogSkill {
  /** Stable join key: mentor courses and lessons are tagged with these slugs. */
  slug: string;
  name: string;
  category: string;
  /** First band that requires this skill; it applies to every band above too. */
  band: Band;
  importance: Importance;
  keywords: string[];
}

export interface CatalogField {
  slug: string;
  name: string;
  aliases: string[];
  titles: Record<Band, string>;
  skills: CatalogSkill[];
}

export interface TrendingTarget {
  company: string;
  field: string;
  level: string;
  label: string;
}

export interface TargetSkillsCatalog {
  version: 1;
  bands: { slug: Band; name: string }[];
  /** company slug → level code → band */
  companyBands: Record<string, Record<string, Band>>;
  fields: CatalogField[];
  /** Extra skills one company asks for on top of the field's. */
  companySkills: Record<string, CatalogSkill[]>;
  trending: TrendingTarget[];
  /** Ladders for companies that career-levels.json doesn't list (yet). */
  fallbackLadders?: Record<string, CareerCompany>;
}

export const catalog = catalogJson as unknown as TargetSkillsCatalog;

/** career-levels companies we have skills for, plus fallback ladders for any it lacks. */
export function targetCompanies(fromCareer: CareerCompany[]): CareerCompany[] {
  const known = fromCareer.filter((c) => catalog.companyBands[c.slug]);
  const extra = Object.values(catalog.fallbackLadders ?? {}).filter(
    (f) => !known.some((c) => c.slug === f.slug),
  );
  return [...known, ...extra];
}

const BAND_ORDER: Band[] = ['entry', 'mid', 'senior', 'staff', 'principal'];

export function bandOf(company: string, level: string): Band | null {
  return catalog.companyBands[company]?.[level] ?? null;
}

/** Skills required at company + field + level, lowest band first. */
export function requiredSkills(company: string, field: string, level: string): CatalogSkill[] {
  const band = bandOf(company, level);
  const f = catalog.fields.find((x) => x.slug === field);
  if (!band || !f) return [];
  const max = BAND_ORDER.indexOf(band);
  const bySlug = new Map<string, CatalogSkill>();
  for (const s of [...f.skills, ...(catalog.companySkills[company] ?? [])]) {
    if (BAND_ORDER.indexOf(s.band) <= max) bySlug.set(s.slug, s);
  }
  return [...bySlug.values()].sort(
    (a, b) => BAND_ORDER.indexOf(a.band) - BAND_ORDER.indexOf(b.band),
  );
}

/** Job Function search: field names and aliases, case-insensitive. */
export function searchFields(query: string): CatalogField[] {
  const q = query.trim().toLowerCase();
  if (!q) return catalog.fields;
  return catalog.fields.filter(
    (f) =>
      f.name.toLowerCase().includes(q) || f.aliases.some((a) => a.includes(q) || q.includes(a)),
  );
}

/* ------------------------------------------------------------------ */
/*  Gap list: the shape other features read                           */
/* ------------------------------------------------------------------ */

export interface CurrentLevel {
  /** career-levels company slug, e.g. "microsoft" */
  company: string;
  /** level code on that ladder, e.g. "61" */
  level: string;
}

export interface TargetRole extends CurrentLevel {
  /** field slug, e.g. "software-engineering" */
  field: string;
  /** display title, e.g. "Microsoft SDE II (61)" */
  title: string;
}

export interface SkillGap {
  slug: string;
  name: string;
  category: string;
  importance: Importance;
  /** First band that needs it; equal to the target's band = new at this level. */
  band: Band;
  rating: MatchRating;
  /** Short evidence from the resume, or what is missing. */
  evidence?: string;
}

export interface GapListV1 {
  version: 1;
  created: string;
  current?: CurrentLevel;
  target: TargetRole;
  /** Red first, then yellow, then green; core before nice within each. */
  skills: SkillGap[];
  counts: Record<MatchRating, number>;
  /** 'resume' = keyword check on the resume text; 'none' = no resume, all red. */
  ratedFrom: 'resume' | 'none';
}

/* ------------------------------------------------------------------ */
/*  Rating                                                              */
/* ------------------------------------------------------------------ */

function snippet(text: string, index: number, len: number): string {
  let start = Math.max(0, text.lastIndexOf('\n', index) + 1, index - 60);
  // Don't cut a word in half at the start.
  while (start > 0 && /\w/.test(text[start - 1]) && start < index) start++;
  const nl = text.indexOf('\n', index + len);
  const end = Math.min(text.length, nl === -1 ? text.length : nl, index + len + 60);
  const s = text.slice(start, end).replace(/\s+/g, ' ').trim();
  return (start > 0 ? '…' : '') + s + (end < text.length ? '…' : '');
}

/**
 * Quick resume check: 2+ distinct keywords = green, 1 = yellow, none = red.
 * A stand-in until /learn:match rates the target's skills with the AI tutor.
 */
export function rateSkill(
  skill: CatalogSkill,
  resume: string,
): Pick<SkillGap, 'rating' | 'evidence'> {
  if (!resume.trim()) return { rating: 'red', evidence: 'No resume yet.' };
  const lower = resume.toLowerCase();
  const hits: { kw: string; at: number }[] = [];
  for (const kw of skill.keywords) {
    const at = lower.indexOf(kw.toLowerCase());
    if (at >= 0) hits.push({ kw, at });
  }
  if (hits.length === 0) {
    return {
      rating: 'red',
      evidence: `Nothing in your resume shows ${skill.name.toLowerCase()} yet.`,
    };
  }
  const first = hits[0];
  const quote = `"${snippet(resume, first.at, first.kw.length)}"`;
  return hits.length >= 2
    ? { rating: 'green', evidence: quote }
    : { rating: 'yellow', evidence: `Some evidence: ${quote}` };
}

const RANK: Record<MatchRating, number> = { red: 0, yellow: 1, green: 2 };

export function buildGapList(
  target: TargetRole,
  resume: string,
  current?: CurrentLevel | null,
): GapListV1 {
  const skills: SkillGap[] = requiredSkills(target.company, target.field, target.level).map(
    (s) => ({
      slug: s.slug,
      name: s.name,
      category: s.category,
      importance: s.importance,
      band: s.band,
      ...rateSkill(s, resume),
    }),
  );
  skills.sort(
    (a, b) =>
      RANK[a.rating] - RANK[b.rating] ||
      (a.importance === b.importance ? 0 : a.importance === 'core' ? -1 : 1),
  );
  const counts = { green: 0, yellow: 0, red: 0 };
  for (const s of skills) counts[s.rating]++;
  return {
    version: 1,
    created: new Date().toISOString().slice(0, 10),
    ...(current ? { current } : {}),
    target,
    skills,
    counts,
    ratedFrom: resume.trim() ? 'resume' : 'none',
  };
}

/* ------------------------------------------------------------------ */
/*  Shared state                                                        */
/* ------------------------------------------------------------------ */

export const STORAGE_KEY = 'la.targetGaps';
const PLACEMENT_KEY = 'learn-anything:placement';
const WRITE_HEADERS = { 'X-Learn-Anything': '1', 'Content-Type': 'application/json' };

function readStored(): GapListV1 | null {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    return v && v.version === 1 && v.target && Array.isArray(v.skills) ? v : null;
  } catch {
    return null;
  }
}

/** Current level from the level-placement page, if it has run (any of a few likely shapes). */
function readPlacement(): CurrentLevel | null {
  try {
    const v = JSON.parse(localStorage.getItem(PLACEMENT_KEY) ?? 'null');
    const c = v?.current ?? v?.placement ?? v;
    return typeof c?.company === 'string' && typeof c?.level === 'string'
      ? { company: c.company, level: c.level }
      : null;
  } catch {
    return null;
  }
}

const gaps: Ref<GapListV1 | null> = ref(typeof localStorage !== 'undefined' ? readStored() : null);
const current: Ref<CurrentLevel | null> = ref(
  typeof localStorage !== 'undefined' ? (readStored()?.current ?? readPlacement()) : null,
);

function persist(): void {
  if (!gaps.value) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(gaps.value));
  } catch {
    // storage full or blocked: the in-memory copy still works
  }
  // Also save to .learn/target.json so the /learn commands can read it (best effort).
  void fetch('/api/target', {
    method: 'PUT',
    headers: WRITE_HEADERS,
    body: JSON.stringify(gaps.value),
  }).catch(() => {});
}

/** Gap list for the chosen target, shared by the target page, mentor matching and progress. */
export function useTargetGaps() {
  return {
    gaps,
    current,
    /** Red and yellow skills, red first: what mentor courses should cover. */
    openGaps: computed(() => gaps.value?.skills.filter((s) => s.rating !== 'green') ?? []),
    setCurrent(c: CurrentLevel | null) {
      current.value = c;
      if (gaps.value) {
        gaps.value = { ...gaps.value, current: c ?? undefined };
        persist();
      }
    },
    /** Rate the target's required skills against the resume text and save the list. */
    setTarget(target: TargetRole, resume: string) {
      gaps.value = buildGapList(target, resume, current.value);
      persist();
      return gaps.value;
    },
    /** For learning progress: mark a skill closed (or partly) as lessons are done. */
    setSkillRating(slug: string, rating: MatchRating, evidence?: string) {
      if (!gaps.value) return;
      const skills = gaps.value.skills.map((s) =>
        s.slug === slug ? { ...s, rating, ...(evidence ? { evidence } : {}) } : s,
      );
      const counts = { green: 0, yellow: 0, red: 0 };
      for (const s of skills) counts[s.rating]++;
      gaps.value = { ...gaps.value, skills, counts };
      persist();
    },
    clear() {
      gaps.value = null;
      localStorage.removeItem(STORAGE_KEY);
    },
  };
}
