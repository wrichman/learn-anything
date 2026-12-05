import { ref, type Ref } from 'vue';
import defaultData from '@/data/career-levels.default.json';

export type TrackColor = 'orange' | 'green' | 'blue' | 'purple' | 'red' | 'gray';

export interface LevelComp {
  /** Yearly total. Computed from the parts when left out. */
  total?: number;
  salary?: number;
  /** Yearly stock value. */
  stock?: number;
  bonus?: number;
  location?: string;
  /** Where the figures come from, e.g. "Estimate", shown under the breakdown. */
  note?: string;
}

export interface CareerLevel {
  code: string;
  title?: string;
  /** Relative height on the shared scale, so equivalent levels line up across companies. */
  span?: number;
  comp?: LevelComp | null;
  /** Course section for the promotion INTO this level: a domain slug in the company's course topic. */
  courseDomain?: string;
}

export interface CareerCompany {
  slug: string;
  name: string;
  color?: TrackColor;
  /** Slug of a Learn Anything topic that teaches this ladder (one domain per promotion). */
  courseTopic?: string;
  /** Website used to fetch the logo (favicon); defaults to `<slug>.com`. */
  domain?: string;
  /** Logo image URL; overrides the favicon. */
  logo?: string;
  /** Intro video shown at the top of the course's Skill match page (a YouTube link). */
  courseVideo?: CourseVideo;
  levels: CareerLevel[];
}

export interface CourseVideo {
  url: string;
  title?: string;
  channel?: string;
}

export interface CareerLevelsData {
  currency: string;
  defaultLocation?: string;
  companies: CareerCompany[];
}

/** 'project' = .learn/career-levels.json was found; 'default' = the bundled example ladders. */
export type CareerLevelsSource = 'project' | 'default';

function isCareerLevelsData(value: unknown): value is CareerLevelsData {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<CareerLevelsData>;
  return (
    Array.isArray(v.companies) &&
    v.companies.every((c) => c && typeof c.name === 'string' && Array.isArray(c.levels))
  );
}

export function compTotal(comp: LevelComp | null | undefined): number | null {
  if (!comp) return null;
  if (typeof comp.total === 'number') return comp.total;
  const parts = [comp.salary, comp.stock, comp.bonus].filter(
    (n): n is number => typeof n === 'number',
  );
  return parts.length > 0 ? parts.reduce((a, b) => a + b, 0) : null;
}

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${Math.round(amount).toLocaleString()} ${currency}`;
  }
}

const data: Ref<CareerLevelsData> = ref(defaultData as CareerLevelsData);
const source: Ref<CareerLevelsSource> = ref('default');
const loaded = ref(false);
let pending: Promise<void> | null = null;

async function load(): Promise<void> {
  try {
    const res = await fetch('/api/career-levels');
    if (res.ok) {
      const body: unknown = await res.json();
      if (isCareerLevelsData(body)) {
        data.value = body;
        source.value = 'project';
      }
    }
  } catch {
    // No API (or no project file): keep the bundled default.
  } finally {
    loaded.value = true;
  }
}

/** Shared, load-once career ladder data for the page and the sidebar. */
export function useCareerLevels() {
  if (!pending) pending = load();
  return { data, source, loaded, reload: () => (pending = load()) };
}
