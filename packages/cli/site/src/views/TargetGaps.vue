<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useCareerLevels, type CareerCompany } from '@/composables/useCareerLevels';
import { useProfile } from '@/composables/useProfile';
import {
  bandOf,
  catalog,
  requiredSkills,
  searchFields,
  useTargetGaps,
  type CatalogField,
  type SkillGap,
  type TrendingTarget,
} from '@/composables/useTargetGaps';
import MatchBadge from '@/components/match/MatchBadge.vue';

const route = useRoute();
const router = useRouter();
const { data: career } = useCareerLevels();
const { files, refresh: refreshProfile } = useProfile();
const { gaps, current, setCurrent, setTarget } = useTargetGaps();

/* ---------------- Current level (from placement or ?company=&level=) ---------------- */

const q = route.query;
if (typeof q.company === 'string' && typeof q.level === 'string') {
  setCurrent({ company: q.company, level: q.level });
}

/* ---------------- Picker state ---------------- */

const company = ref<string>(gaps.value?.target.company ?? current.value?.company ?? 'microsoft');
const field = ref<string>(gaps.value?.target.field ?? 'software-engineering');
const level = ref<string>(gaps.value?.target.level ?? '');

const companies = computed(() =>
  career.value.companies.filter((c) => catalog.companyBands[c.slug]),
);
const ladder = computed<CareerCompany | null>(
  () => career.value.companies.find((c) => c.slug === company.value) ?? null,
);
const fieldInfo = computed<CatalogField | null>(
  () => catalog.fields.find((f) => f.slug === field.value) ?? null,
);

/** Levels at or below the learner's current one (same company) are behind them. */
const currentIndex = computed(() =>
  current.value?.company === company.value
    ? (ladder.value?.levels.findIndex((l) => l.code === current.value?.level) ?? -1)
    : -1,
);

function levelTitle(code: string): string {
  const l = ladder.value?.levels.find((x) => x.code === code);
  const band = bandOf(company.value, code);
  // Software ladders have their own titles; in-between codes (Microsoft 62, 64…) have none.
  if (field.value === 'software-engineering') return l?.title ?? '';
  return band && fieldInfo.value ? fieldInfo.value.titles[band] : (l?.title ?? '');
}

/** Default target: the first level above the current one with a new title, else the next. */
function defaultLevel(): string {
  const levels = ladder.value?.levels ?? [];
  const from = currentIndex.value;
  if (from >= 0) {
    const titled = levels.slice(from + 1).find((l) => l.title);
    return (titled ?? levels[from + 1] ?? levels[from]).code;
  }
  return levels.find((l) => bandOf(company.value, l.code) === 'mid')?.code ?? levels[0]?.code ?? '';
}

watch(
  [company, ladder],
  () => {
    if (!ladder.value?.levels.some((l) => l.code === level.value)) level.value = defaultLevel();
  },
  { immediate: true },
);

/* ---------------- Job Function search + trending ---------------- */

const search = ref('');
const searchOpen = ref(false);
const searchResults = computed(() => searchFields(search.value));

function closeSearchSoon() {
  setTimeout(() => (searchOpen.value = false), 150);
}

function pickField(f: CatalogField) {
  field.value = f.slug;
  search.value = '';
  searchOpen.value = false;
}

function pickTrending(t: TrendingTarget) {
  company.value = t.company;
  field.value = t.field;
  level.value = t.level;
}

function isTrendingActive(t: TrendingTarget) {
  return t.company === company.value && t.field === field.value && t.level === level.value;
}

/* ---------------- Resume text ---------------- */

const resume = ref('');
const resumeSource = ref<'profile' | 'pasted' | 'sample' | null>(null);
const pasting = ref(false);
const pasteDraft = ref('');

const SAMPLE_RESUME = `Software Engineer, Microsoft (Azure Storage) — 2023 to present
- Built and shipped a C# service for blob tiering used in production by 40k customers.
- Owned the retry-policy feature end to end, from spec to rollout.
- Wrote unit tests and integration tests (xUnit), raising test coverage from 55% to 80%.
- Investigated and fixed latency regressions; cut p99 latency by 30%.
- Took part in on-call rotation; monitoring with Azure Monitor and Grafana dashboards.
- Reviewed pull requests for 3 teammates; uses Git and Azure DevOps pipelines daily.
Education: B.S. Computer Science — algorithms, data structures, operating systems.`;

async function loadProfileText() {
  await refreshProfile();
  for (const kind of ['resume', 'linkedin'] as const) {
    const f = files.value.find((x) => x.kind === kind && /\.(txt|md)$/i.test(x.name));
    if (!f) continue;
    try {
      const res = await fetch(`/api/profile/file?kind=${kind}`);
      if (res.ok) {
        resume.value = await res.text();
        resumeSource.value = 'profile';
        return;
      }
    } catch {
      // fall through to paste / sample
    }
  }
}

function usePasted() {
  if (!pasteDraft.value.trim()) return;
  resume.value = pasteDraft.value;
  resumeSource.value = 'pasted';
  pasting.value = false;
}

function useSample() {
  resume.value = SAMPLE_RESUME;
  resumeSource.value = 'sample';
  pasting.value = false;
}

onMounted(loadProfileText);

/* ---------------- Gap list ---------------- */

const targetTitle = computed(() => {
  const name = ladder.value?.name ?? company.value;
  const title = levelTitle(level.value);
  return `${name} ${title || 'Level'} (${level.value})`.replace(/\s+/g, ' ');
});

const ready = computed(
  () => !!level.value && requiredSkills(company.value, field.value, level.value).length > 0,
);

watch(
  [company, field, level, resume],
  () => {
    if (!ready.value) return;
    setTarget(
      { company: company.value, field: field.value, level: level.value, title: targetTitle.value },
      resume.value,
    );
  },
  { immediate: true },
);

const targetBand = computed(() => bandOf(company.value, level.value));

const groups = computed(() => {
  const skills = gaps.value?.skills ?? [];
  return [
    { rating: 'red' as const, title: 'Gaps to close', items: skills.filter((s) => s.rating === 'red') },
    { rating: 'yellow' as const, title: 'Partly there', items: skills.filter((s) => s.rating === 'yellow') },
    { rating: 'green' as const, title: 'Already strong', items: skills.filter((s) => s.rating === 'green') },
  ].filter((g) => g.items.length > 0);
});

const total = computed(() => gaps.value?.skills.length ?? 0);
const pct = (n: number) => (total.value ? `${(n / total.value) * 100}%` : '0%');
const openCount = computed(() => (gaps.value ? gaps.value.counts.red + gaps.value.counts.yellow : 0));

const currentLabel = computed(() => {
  const c = current.value;
  if (!c) return null;
  const co = career.value.companies.find((x) => x.slug === c.company);
  const l = co?.levels.find((x) => x.code === c.level);
  return `${co?.name ?? c.company} ${l?.title ?? ''} (${c.level})`.replace(/\s+/g, ' ');
});

function isNew(s: SkillGap) {
  return s.band === targetBand.value;
}

function findMentors() {
  const skills = (gaps.value?.skills ?? []).filter((s) => s.rating !== 'green').map((s) => s.slug);
  void router.push({
    path: '/mentors',
    query: {
      skills: skills.join(','),
      company: company.value,
      field: field.value,
      level: level.value,
    },
  });
}
</script>

<template>
  <div class="w-full max-w-5xl pr-0 lg:pr-8">
    <div class="mb-2 flex items-center gap-3">
      <span class="h-6 w-1 shrink-0 rounded-full bg-brand-2" />
      <h1>Your target and gaps</h1>
    </div>
    <p class="mb-6 max-w-2xl text-sm text-text-3">
      Pick the role you want next. We check each skill it needs against your resume.
    </p>

    <!-- Current level -->
    <div
      v-if="currentLabel"
      class="mb-6 inline-flex items-center gap-2 rounded-full border border-(--color-divider) bg-(--color-bg-soft) px-3 py-1 text-sm"
    >
      <span class="text-text-3">You're at</span>
      <span class="font-medium text-text-1">{{ currentLabel }}</span>
    </div>

    <!-- Picker -->
    <section class="mb-8 rounded-xl border border-(--color-divider) bg-(--color-bg-soft) p-5">
      <!-- Job Function search -->
      <label class="mb-1.5 block text-xs font-semibold tracking-wide text-text-3 uppercase">
        Job function
      </label>
      <div class="relative mb-4">
        <input
          v-model="search"
          type="search"
          :placeholder="fieldInfo ? fieldInfo.name : 'Search job functions'"
          class="w-full rounded-lg border border-(--color-divider) bg-(--color-bg) px-3 py-2 text-sm text-text-1 outline-none focus:border-brand-2"
          aria-label="Search job functions"
          @focus="searchOpen = true"
          @blur="closeSearchSoon"
        />
        <ul
          v-if="searchOpen"
          class="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-(--color-divider) bg-(--color-bg) shadow-lg"
          role="listbox"
        >
          <li v-if="searchResults.length === 0" class="px-3 py-2 text-sm text-text-3">
            No job function matches "{{ search }}".
          </li>
          <li
            v-for="f in searchResults"
            :key="f.slug"
            role="option"
            :aria-selected="f.slug === field"
            class="cursor-pointer px-3 py-2 text-sm hover:bg-(--color-bg-soft)"
            :class="f.slug === field ? 'font-medium text-text-1' : 'text-text-2'"
            @mousedown.prevent="pickField(f)"
          >
            {{ f.name }}
            <span class="ml-1 text-xs text-text-3">{{ f.aliases.slice(0, 3).join(', ') }}</span>
          </li>
        </ul>
      </div>

      <!-- Trending -->
      <div class="mb-5">
        <div class="mb-1.5 text-xs font-semibold tracking-wide text-text-3 uppercase">Trending</div>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="t in catalog.trending"
            :key="t.label"
            type="button"
            class="cursor-pointer rounded-full border px-3 py-1 text-sm transition-colors"
            :class="
              isTrendingActive(t)
                ? 'border-brand-2 bg-(--color-brand-soft) font-medium text-text-1'
                : 'border-(--color-divider) text-text-2 hover:border-(--color-border) hover:text-text-1'
            "
            @click="pickTrending(t)"
          >
            🔥 {{ t.label }}
          </button>
        </div>
      </div>

      <!-- Company -->
      <div class="mb-1.5 text-xs font-semibold tracking-wide text-text-3 uppercase">Company</div>
      <div class="mb-5 flex flex-wrap gap-2" role="radiogroup" aria-label="Company">
        <button
          v-for="c in companies"
          :key="c.slug"
          type="button"
          role="radio"
          :aria-checked="c.slug === company"
          class="cursor-pointer rounded-lg border px-4 py-1.5 text-sm transition-colors"
          :class="
            c.slug === company
              ? 'border-brand-2 bg-(--color-brand-soft) font-medium text-text-1'
              : 'border-(--color-divider) text-text-2 hover:text-text-1'
          "
          @click="company = c.slug"
        >
          {{ c.name }}
        </button>
      </div>

      <!-- Level -->
      <div class="mb-1.5 text-xs font-semibold tracking-wide text-text-3 uppercase">
        Target level · {{ fieldInfo?.name }}
      </div>
      <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Target level">
        <button
          v-for="(l, i) in ladder?.levels ?? []"
          :key="l.code"
          type="button"
          role="radio"
          :aria-checked="l.code === level"
          class="flex cursor-pointer flex-col items-start rounded-lg border px-3 py-1.5 text-left transition-colors"
          :class="[
            l.code === level
              ? 'border-brand-2 bg-(--color-brand-soft) text-text-1'
              : 'border-(--color-divider) text-text-2 hover:text-text-1',
            currentIndex >= 0 && i < currentIndex ? 'opacity-50' : '',
          ]"
          @click="level = l.code"
        >
          <span class="text-sm font-semibold">
            {{ l.code }}
            <span
              v-if="i === currentIndex"
              class="ml-1 rounded bg-(--color-divider) px-1 text-[10px] font-medium text-text-2"
              >YOU</span
            >
          </span>
          <span class="text-[11px] text-text-3">{{ levelTitle(l.code) || '—' }}</span>
        </button>
      </div>
    </section>

    <!-- Resume source -->
    <div class="mb-4 flex flex-wrap items-center gap-3 text-sm">
      <template v-if="resumeSource">
        <span class="text-text-3">
          Rated against
          {{ resumeSource === 'profile' ? 'your uploaded resume' : resumeSource === 'pasted' ? 'your pasted resume' : 'a sample resume' }}.
        </span>
        <button type="button" class="cursor-pointer text-brand-1 hover:underline" @click="pasting = !pasting">
          Paste a different one
        </button>
      </template>
      <template v-else>
        <span class="text-text-2">No resume text yet, so every skill shows as a gap.</span>
        <button type="button" class="cursor-pointer text-brand-1 hover:underline" @click="pasting = !pasting">
          Paste your resume
        </button>
        <button type="button" class="cursor-pointer text-brand-1 hover:underline" @click="useSample">
          Try a sample resume
        </button>
      </template>
    </div>
    <div v-if="pasting" class="mb-6">
      <textarea
        v-model="pasteDraft"
        rows="6"
        class="w-full rounded-lg border border-(--color-divider) bg-(--color-bg) p-3 text-sm text-text-1 outline-none focus:border-brand-2"
        placeholder="Paste your resume text here"
      />
      <div class="mt-2 flex gap-3">
        <button
          type="button"
          class="cursor-pointer rounded-lg bg-brand-2 px-4 py-1.5 text-sm font-medium text-white"
          @click="usePasted"
        >
          Check my gaps
        </button>
        <button type="button" class="cursor-pointer text-sm text-brand-1 hover:underline" @click="useSample">
          Use the sample instead
        </button>
      </div>
    </div>

    <!-- Gaps -->
    <section v-if="gaps && ready">
      <header class="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 class="!m-0 !border-0 !p-0 text-xl font-semibold text-text-1">
            {{ gaps.target.title }}
          </h2>
          <p class="mt-1 text-sm text-text-3">
            {{ total }} skills required ·
            <span class="font-medium text-text-1">{{ gaps.counts.green }} strong</span>,
            {{ gaps.counts.yellow }} partial, {{ gaps.counts.red }} to close
          </p>
        </div>
        <button
          v-if="openCount > 0"
          type="button"
          class="cursor-pointer rounded-lg bg-brand-2 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-90"
          @click="findMentors"
        >
          Find mentor courses for {{ openCount }} gaps →
        </button>
      </header>

      <!-- Stacked bar -->
      <div class="mb-6 flex h-2.5 w-full overflow-hidden rounded-full bg-(--color-divider)" aria-hidden="true">
        <div class="bg-(--match-green-badge)" :style="{ width: pct(gaps.counts.green) }" />
        <div class="bg-(--match-yellow-badge)" :style="{ width: pct(gaps.counts.yellow) }" />
        <div class="bg-(--match-red-badge)" :style="{ width: pct(gaps.counts.red) }" />
      </div>

      <div v-for="g in groups" :key="g.rating" class="mb-6">
        <h3 class="!mt-0 mb-2 flex items-center gap-2 text-sm font-semibold text-text-2">
          <MatchBadge :rating="g.rating" size="sm" />
          {{ g.title }} <span class="font-normal text-text-3">({{ g.items.length }})</span>
        </h3>
        <ul class="divide-y divide-(--color-divider) rounded-xl border border-(--color-divider)">
          <li v-for="s in g.items" :key="s.slug" class="flex items-start gap-3 px-4 py-3">
            <MatchBadge :rating="s.rating" size="sm" class="mt-0.5" />
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-medium text-text-1">{{ s.name }}</span>
                <span class="rounded bg-(--color-bg-soft) px-1.5 py-0.5 text-[11px] text-text-3">
                  {{ s.category }}
                </span>
                <span
                  v-if="s.importance === 'core'"
                  class="rounded px-1.5 py-0.5 text-[11px] font-medium text-text-2 ring-1 ring-(--color-divider)"
                  >Core</span
                >
                <span
                  v-if="isNew(s)"
                  class="rounded bg-(--color-brand-soft) px-1.5 py-0.5 text-[11px] font-medium text-brand-1"
                  >New at this level</span
                >
              </div>
              <p v-if="s.evidence" class="mt-1 text-xs leading-relaxed text-text-3">{{ s.evidence }}</p>
            </div>
          </li>
        </ul>
      </div>
    </section>
    <p v-else class="py-10 text-center text-sm text-text-3">
      Pick a company and level to see the skills it needs.
    </p>
  </div>
</template>
