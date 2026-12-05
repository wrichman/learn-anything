import { computed, type Ref } from 'vue';
import type { CareerCompany, CareerLevelsData } from '@/composables/useCareerLevels';
import { bandOf, catalog } from '@/composables/useTargetGaps';

/** Companies that have both a ladder and a skills band map. */
export function targetCompanies(career: Ref<CareerLevelsData>) {
  return computed(() => career.value.companies.filter((c) => catalog.companyBands[c.slug]));
}

/** Display title for a level, by field (non-software fields use the field's band titles). */
export function levelTitle(
  ladder: CareerCompany | null,
  company: string,
  field: string,
  code: string,
): string {
  const levels = ladder?.levels ?? [];
  const i = levels.findIndex((x) => x.code === code);
  // In-between codes (Microsoft 60, 62…) have no title: use the nearest titled level below.
  const titled = levels
    .slice(0, i + 1)
    .reverse()
    .find((x) => x.title);
  const l = titled ?? levels[i];
  if (field === 'software-engineering') return l?.title || code;
  const band = bandOf(company, code);
  const f = catalog.fields.find((x) => x.slug === field);
  return (band && f?.titles[band]) || l?.title || code;
}

/** Levels worth offering: titled ones with a skills band, plus the learner's current one. */
export function levelOptions(ladder: CareerCompany | null, company: string, currentCode?: string) {
  return (ladder?.levels ?? []).filter(
    (l) => bandOf(company, l.code) && (l.title || l.code === currentCode),
  );
}

/** Default target: the first titled level above the current one, else the first mid-band level. */
export function defaultTarget(
  ladder: CareerCompany | null,
  company: string,
  currentCode?: string,
): string {
  const levels = ladder?.levels ?? [];
  const from = currentCode ? levels.findIndex((l) => l.code === currentCode) : -1;
  if (from >= 0) {
    const next = levels.slice(from + 1).find((l) => l.title && bandOf(company, l.code));
    if (next) return next.code;
  }
  return levels.find((l) => bandOf(company, l.code) === 'mid')?.code ?? levels[0]?.code ?? '';
}
