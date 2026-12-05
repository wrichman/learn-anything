<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import OnboardingShell from '@/components/onboarding/OnboardingShell.vue';
import { useCareerLevels } from '@/composables/useCareerLevels';
import { usePlacement } from '@/composables/usePlacement';
import { useOnboarding } from '@/composables/useOnboarding';
import { catalog, requiredSkills, searchFields, type TrendingTarget } from '@/composables/useTargetGaps';
import { defaultTarget, levelOptions, levelTitle, targetCompanies } from '@/composables/useOnboardingTarget';

const router = useRouter();
const { data: career } = useCareerLevels();
const { placement } = usePlacement();
const { profile, setTarget } = useOnboarding();

const companies = targetCompanies(career);

/** Suggest a field from the resume's current title. */
function suggestedField(): string {
  const title = (placement.value?.currentTitle ?? '').toLowerCase();
  if (!title) return '';
  return catalog.fields.find((f) => f.aliases.some((a) => title.includes(a)) || title.includes(f.name.toLowerCase()))?.slug ?? '';
}

const suggested = suggestedField();
const field = ref(profile.value.target?.field ?? (suggested || ''));
const company = ref(
  profile.value.target?.company ??
    (placement.value && catalog.companyBands[placement.value.company] ? placement.value.company : 'microsoft'),
);
const ladder = computed(() => companies.value.find((c) => c.slug === company.value) ?? null);
const currentCode = computed(() =>
  placement.value?.company === company.value ? placement.value.levelCode : undefined,
);
const level = ref(profile.value.target?.level ?? '');

watch(
  [company, ladder],
  () => {
    if (!levelOptions(ladder.value, company.value, currentCode.value).some((l) => l.code === level.value))
      level.value = defaultTarget(ladder.value, company.value, currentCode.value);
  },
  { immediate: true },
);

const levels = computed(() => levelOptions(ladder.value, company.value, currentCode.value).slice(0, 6));
const currentIndex = computed(() => levels.value.findIndex((l) => l.code === currentCode.value));

/* Job Function search */
const query = ref('');
const fields = computed(() => searchFields(query.value));
const fieldName = computed(() => catalog.fields.find((f) => f.slug === field.value)?.name ?? '');

/* Trending targets: one tap sets all three. */
function pickTrending(t: TrendingTarget) {
  company.value = t.company;
  field.value = t.field;
  level.value = t.level;
}
const isTrending = (t: TrendingTarget) =>
  t.company === company.value && t.field === field.value && t.level === level.value;

const companyOpen = ref(false);
const initials = (name: string) => name.slice(0, 2).toUpperCase();

const summary = computed(() => [
  fieldName.value || 'Pick a role',
  ladder.value?.name ?? '',
  level.value ? `${levelTitle(ladder.value, company.value, field.value, level.value)} (${level.value})` : '',
]);
const skillCount = computed(() =>
  field.value && level.value ? requiredSkills(company.value, field.value, level.value).length : 0,
);

function next() {
  setTarget({ company: company.value, field: field.value, level: level.value });
  void router.push('/welcome/gap');
}
</script>

<template>
  <OnboardingShell
    :step="2"
    title="Where do you want to go?"
    subtitle="Only the job function is required."
    :can-continue="!!field && !!level"
    @back="router.push('/welcome/profile')"
    @continue="next"
  >
    <template #caption>
      <p class="truncate text-sm font-medium">{{ summary.filter(Boolean).join(' · ') }}</p>
    </template>

    <template #left>
      <div class="w-full max-w-[400px]">
        <p class="mb-4 text-sm font-medium text-(--color-text-2)">Your target</p>
        <div class="ob-card p-6">
          <p :key="summary.join()" class="ob-pop text-[22px] font-semibold leading-snug tracking-[-0.015em]">
            <template v-for="(s, i) in summary.filter(Boolean)" :key="i">
              <span v-if="i" class="text-(--color-text-3)"> · </span>
              <span :class="!field && i === 0 ? 'text-(--color-text-3)' : ''">{{ s }}</span>
            </template>
          </p>
          <div class="mt-5 flex items-center gap-2 border-t border-(--color-divider) pt-4 text-sm text-(--color-text-2)">
            <svg class="h-4 w-4 text-(--color-text-3)" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5zM14 3v5h5M9 13h6M9 17h4" /></svg>
            <span v-if="skillCount"><span class="font-medium text-(--color-text-1) tabular-nums">{{ skillCount }}</span> skills this level asks for</span>
            <span v-else>Pick a job function to see the skills</span>
          </div>
        </div>
        <p class="mt-5 text-sm leading-relaxed text-(--color-text-3)">
          We compare your resume against what this role actually asks for.
        </p>
      </div>
    </template>

    <!-- Job function -->
    <section>
      <label class="ob-label" for="ob-role">Job Function <span class="text-(--color-brand-2)">*</span></label>
      <div class="relative">
        <svg class="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-(--color-text-3)" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input id="ob-role" v-model="query" class="ob-input" placeholder="Search all roles" />
      </div>
      <p class="mt-4 mb-2.5 text-xs font-medium text-(--color-text-3)">{{ query ? 'Matching roles' : 'Job functions' }}</p>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="f in fields"
          :key="f.slug"
          type="button"
          class="ob-chip"
          :aria-pressed="f.slug === field"
          @click="field = f.slug === field ? '' : f.slug"
        >
          <svg v-if="f.slug === field" class="-ml-1 h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          {{ f.name }}
        </button>
        <p v-if="!fields.length" class="text-sm text-(--color-text-3)">No role matches “{{ query }}” yet.</p>
      </div>
      <p v-if="suggested && field === suggested" class="mt-3 flex items-center gap-1.5 text-[13px] text-(--color-text-2)">
        <svg class="h-3.5 w-3.5 text-(--color-brand-2)" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        Suggested from your resume
      </p>

      <p class="mt-5 mb-2.5 text-xs font-medium text-(--color-text-3)">Trending roles</p>
      <div class="flex flex-wrap gap-2">
        <button
          v-for="t in catalog.trending"
          :key="t.label"
          type="button"
          class="ob-chip !h-8 !px-3 !text-[13px]"
          :aria-pressed="isTrending(t)"
          @click="pickTrending(t)"
        >
          {{ t.label }}
        </button>
      </div>
    </section>

    <!-- Company -->
    <section class="mt-8">
      <span class="ob-label">Target company</span>
      <div class="relative">
        <button
          type="button"
          :aria-expanded="companyOpen"
          class="flex h-11 w-full items-center gap-3 rounded-lg border border-(--color-divider) bg-(--color-bg-soft) pr-3 pl-2 text-left text-[15px] transition-colors hover:border-(--color-border)"
          @click="companyOpen = !companyOpen"
        >
          <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-(--color-bg) text-[11px] font-semibold text-(--color-text-2) ring-1 ring-(--color-divider) ring-inset">
            {{ initials(ladder?.name ?? '') }}
          </span>
          <span class="flex-1 truncate">{{ ladder?.name }}</span>
          <svg class="h-4 w-4 text-(--color-text-3) transition-transform" :class="companyOpen ? 'rotate-180' : ''" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M6 9l6 6 6-6" /></svg>
        </button>
        <ul
          v-if="companyOpen"
          class="ob-pop absolute inset-x-0 top-full z-10 mt-1.5 rounded-lg border border-(--color-divider) bg-(--color-bg) p-1 shadow-[0_12px_32px_-12px_rgba(60,60,67,0.3)]"
        >
          <li v-for="c in companies" :key="c.slug" class="list-none">
            <button
              type="button"
              class="flex h-10 w-full items-center gap-3 rounded-md px-2 text-left text-sm transition-colors hover:bg-(--color-bg-soft)"
              @click="company = c.slug; companyOpen = false"
            >
              <span class="flex h-6 w-6 items-center justify-center rounded-md bg-(--color-bg-soft) text-[10px] font-semibold text-(--color-text-2) ring-1 ring-(--color-divider) ring-inset">{{ initials(c.name) }}</span>
              <span class="flex-1">{{ c.name }}</span>
              <svg v-if="c.slug === company" class="h-4 w-4 text-(--color-brand-2)" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            </button>
          </li>
        </ul>
      </div>
    </section>

    <!-- Level -->
    <section class="mt-8">
      <span class="ob-label">Target level</span>
      <div class="grid gap-1.5" :style="{ gridTemplateColumns: `repeat(${levels.length}, minmax(0, 1fr))` }">
        <button
          v-for="(l, i) in levels"
          :key="l.code"
          type="button"
          :disabled="currentIndex >= 0 && i <= currentIndex"
          :aria-pressed="l.code === level"
          class="relative flex min-h-14 flex-col items-center justify-center rounded-lg border px-1 py-2 text-center transition-colors disabled:cursor-default"
          :class="
            l.code === level
              ? 'border-(--color-brand-2) bg-(--color-brand-soft) text-(--color-brand-2)'
              : l.code === currentCode
                ? 'border-transparent bg-(--color-brand-soft) text-(--color-text-1) font-semibold'
                : currentIndex >= 0 && i < currentIndex
                  ? 'border-transparent bg-(--color-bg-soft) text-(--color-text-3)'
                  : 'border-(--color-divider) bg-(--color-bg) hover:border-(--color-border)'
          "
          @click="level = l.code"
        >
          <span class="text-xs font-semibold">{{ l.code }}</span>
          <span class="mt-0.5 line-clamp-2 text-[10.5px] leading-tight">{{ levelTitle(ladder, company, field || 'software-engineering', l.code) }}</span>
          <span v-if="l.code === currentCode" class="absolute -top-2 rounded-full bg-(--color-text-2) px-1.5 text-[10px] font-medium text-white">You</span>
        </button>
      </div>
    </section>
  </OnboardingShell>
</template>
