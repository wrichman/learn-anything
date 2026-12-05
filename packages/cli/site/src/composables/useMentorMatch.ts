import { computed, type Ref } from 'vue';
import defaultCatalog from '@/data/profiles.default.json';

/* ------------------------------------------------------------------ */
/*  Catalog types (src/data/profiles.default.json)                      */
/* ------------------------------------------------------------------ */

export interface MentorLesson {
  id: string;
  title: string;
  minutes?: number;
  /** Skill slugs from target-skills.default.json. */
  skills: string[];
}

export interface MentorCourse {
  id: string;
  title: string;
  summary?: string;
  skills: string[];
  lessons: MentorLesson[];
}

/**
 * A user's public profile. There is no mentor account type: anyone who publishes
 * a course is a mentor, and a user with no courses is only a learner.
 */
export interface UserProfile {
  id: string;
  name: string;
  /** Company slug, as in career-levels.default.json. */
  company: string;
  companyName?: string;
  /** Level code on the company's ladder, e.g. "63". */
  level: string;
  title?: string;
  field?: string;
  focus?: string;
  team?: string;
  years?: number;
  bio?: string;
  /** Secondary action: book time with the mentor. */
  bookingUrl?: string;
  /** Published courses. Empty for learners. */
  courses: MentorCourse[];
}

/** A user who has published at least one course. */
export type Mentor = UserProfile;

export interface MentorCatalog {
  version: 1;
  users: UserProfile[];
}

export function isMentor(user: UserProfile): user is Mentor {
  return user.courses.some((c) => c.lessons.length > 0);
}

export function mentorsIn(catalog: MentorCatalog): Mentor[] {
  return catalog.users.filter(isMentor);
}

/* ------------------------------------------------------------------ */
/*  Input: the gap list (a subset of GapListV1 from useTargetGaps)     */
/* ------------------------------------------------------------------ */

export type GapRating = 'green' | 'yellow' | 'red';

export interface GapSkill {
  slug: string;
  name: string;
  rating: GapRating;
  importance?: 'core' | 'nice';
  category?: string;
}

export interface GapTarget {
  company?: string;
  field?: string;
  level?: string;
  title?: string;
}

/* ------------------------------------------------------------------ */
/*  Output                                                             */
/* ------------------------------------------------------------------ */

export interface LessonMatch {
  mentor: Mentor;
  course: MentorCourse;
  lesson: MentorLesson;
  score: number;
  /** Short labels for why it matched, e.g. ["Microsoft", "Level 64"]. */
  reasons: string[];
}

export interface GapMatches {
  skill: GapSkill;
  matches: LessonMatch[];
}

export interface MatchOptions {
  /** Most lessons to return per gap. */
  perGap?: number;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

function levelNumber(level: string | undefined): number | null {
  if (!level) return null;
  const m = level.match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

/** True when the lesson is tagged with the gap's skill, by slug or by name. */
function lessonCovers(lesson: MentorLesson, skill: GapSkill): boolean {
  const wanted = new Set([skill.slug, slugify(skill.name)]);
  return lesson.skills.some((s) => wanted.has(s));
}

/**
 * Ranks a mentor's lesson for a gap. Company and target level act as filters
 * where possible: a mentor at the target company below the target level is left
 * out, since they haven't made that promotion themselves.
 */
function scoreLesson(
  mentor: Mentor,
  lesson: MentorLesson,
  target: GapTarget,
): { score: number; reasons: string[] } | null {
  let score = 10;
  const reasons: string[] = [];
  const sameCompany = !!target.company && mentor.company === target.company;

  if (sameCompany) {
    score += 6;
    reasons.push(mentor.companyName ?? mentor.company);
    const want = levelNumber(target.level);
    const have = levelNumber(mentor.level);
    if (want !== null && have !== null) {
      if (have < want) return null;
      // Closest to the target level ranks highest: they made this promotion recently.
      score += Math.max(0, 4 - (have - want));
      reasons.push(`Level ${mentor.level}`);
    }
  }

  if (target.field && mentor.field && slugify(mentor.field) === slugify(target.field)) {
    score += 2;
  }

  // A lesson focused on this skill alone beats one that covers it in passing.
  score += lesson.skills.length === 1 ? 1 : 0;
  return { score, reasons };
}

/** Red gaps first, then yellow; core skills before nice-to-haves. */
function gapOrder(a: GapSkill, b: GapSkill): number {
  const r = { red: 0, yellow: 1, green: 2 } as const;
  if (r[a.rating] !== r[b.rating]) return r[a.rating] - r[b.rating];
  return (a.importance === 'nice' ? 1 : 0) - (b.importance === 'nice' ? 1 : 0);
}

/** Matches each red or yellow gap to the best mentor lessons that cover it. */
export function matchMentorLessons(
  skills: GapSkill[],
  target: GapTarget,
  catalog: MentorCatalog = defaultCatalog as MentorCatalog,
  options: MatchOptions = {},
): GapMatches[] {
  const perGap = options.perGap ?? 3;
  const gaps = skills.filter((s) => s.rating === 'red' || s.rating === 'yellow').sort(gapOrder);

  return gaps.map((skill) => {
    const found: LessonMatch[] = [];
    for (const mentor of mentorsIn(catalog)) {
      for (const course of mentor.courses) {
        for (const lesson of course.lessons) {
          if (!lessonCovers(lesson, skill)) continue;
          const scored = scoreLesson(mentor, lesson, target);
          if (scored) found.push({ mentor, course, lesson, ...scored });
        }
      }
    }
    found.sort((a, b) => b.score - a.score || a.lesson.title.localeCompare(b.lesson.title));

    // One lesson per mentor, so a gap shows a choice of mentors.
    const seen = new Set<string>();
    const matches = found.filter((m) => !seen.has(m.mentor.id) && seen.add(m.mentor.id));
    return { skill, matches: matches.slice(0, perGap) };
  });
}

/** The /learn command that runs a mentor lesson in the learner's AI tool. */
export function lessonCommand(m: Pick<LessonMatch, 'lesson' | 'mentor'>): string {
  return `/learn:explain ${m.lesson.title} (from ${m.mentor.name}'s course)`;
}

export function initials(name: string): string {
  return name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

/* ------------------------------------------------------------------ */
/*  Where the Mentors page gets its gaps                               */
/* ------------------------------------------------------------------ */

/** The parts of GapListV1 (useTargetGaps) this page reads. */
export interface GapListLike {
  current?: { company?: string; level?: string };
  target: GapTarget;
  skills: GapSkill[];
}

/** Same key as useTargetGaps, read directly so this feature works on its own. */
export const TARGET_GAPS_KEY = 'la.targetGaps';

export function readStoredGaps(): GapListLike | null {
  try {
    const v = JSON.parse(localStorage.getItem(TARGET_GAPS_KEY) ?? 'null');
    return v && v.target && Array.isArray(v.skills) ? (v as GapListLike) : null;
  } catch {
    return null;
  }
}

function humanize(slug: string): string {
  const s = slug.replace(/-/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export interface PageQuery {
  /** Comma-separated red and yellow slugs, red first (from the Target and gaps page). */
  skills?: string;
  company?: string;
  field?: string;
  level?: string;
}

/**
 * Picks the gaps to show: ?skills= narrows the saved gap list to those slugs, in
 * that order; without a saved list, the slugs alone are shown as gaps. With
 * neither, the demo list is used.
 */
export function resolveGaps(
  query: PageQuery,
  stored: GapListLike | null,
  demo: GapListLike,
): { list: GapListLike; source: 'query' | 'saved' | 'demo' } {
  const slugs = (query.skills ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  const target: GapTarget = {
    ...(stored?.target ?? {}),
    ...(query.company ? { company: query.company } : {}),
    ...(query.field ? { field: query.field } : {}),
    ...(query.level ? { level: query.level } : {}),
  };

  if (slugs.length > 0) {
    const bySlug = new Map((stored?.skills ?? []).map((sk) => [sk.slug, sk]));
    const skills = slugs.map(
      (slug): GapSkill =>
        // Without a saved list there are no ratings: treat each slug as a gap.
        bySlug.get(slug) ?? { slug, name: humanize(slug), rating: 'red' },
    );
    return { list: { current: stored?.current, target, skills }, source: 'query' };
  }
  if (stored) return { list: { ...stored, target }, source: 'saved' };
  return { list: demo, source: 'demo' };
}

/** Reactive wrapper over matchMentorLessons for components. */
export function useMentorMatch(skills: Ref<GapSkill[]>, target: Ref<GapTarget>) {
  const catalog = defaultCatalog as MentorCatalog;
  const matches = computed(() => matchMentorLessons(skills.value, target.value, catalog));
  return { catalog, matches };
}
