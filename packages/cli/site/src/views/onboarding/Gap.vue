<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import OnboardingShell from '@/components/onboarding/OnboardingShell.vue';
import { useCareerLevels } from '@/composables/useCareerLevels';
import { usePlacement } from '@/composables/usePlacement';
import { useOnboarding } from '@/composables/useOnboarding';
import { useTargetGaps, type SkillGap } from '@/composables/useTargetGaps';
import { levelTitle, targetCompanies } from '@/composables/useOnboardingTarget';

const router = useRouter();
const { data: career } = useCareerLevels();
const { placement } = usePlacement();
const { profile, markDone } = useOnboarding();
const { gaps, setCurrent, setTarget } = useTargetGaps();
const companies = targetCompanies(career);

const t = computed(() => profile.value.target);
const ladder = computed(() => companies.value.find((c) => c.slug === t.value?.company) ?? null);
const targetName = computed(() =>
  t.value ? levelTitle(ladder.value, t.value.company, t.value.field, t.value.level) : '',
);

onMounted(() => {
  if (!t.value) {
    void router.replace('/welcome/role');
    return;
  }
  setCurrent(placement.value ? { company: placement.value.company, level: placement.value.levelCode } : null);
  setTarget(
    { ...t.value, title: `${ladder.value?.name ?? t.value.company} ${targetName.value} (${t.value.level})` },
    profile.value.resumeText,
  );
  markDone();
});

const counts = computed(() => gaps.value?.counts ?? { green: 0, yellow: 0, red: 0 });
const total = computed(() => counts.value.green + counts.value.yellow + counts.value.red || 1);
const ready = computed(() => Math.round(((counts.value.green + counts.value.yellow * 0.5) / total.value) * 100));
const toClose = computed<SkillGap[]>(() => (gaps.value?.skills ?? []).filter((s) => s.rating !== 'green').slice(0, 6));

/* Vertical ladder on the left: titled levels, top = highest. */
const ladderRows = computed(() => {
  const all = ladder.value?.levels ?? [];
  const cur = placement.value?.company === t.value?.company ? placement.value?.levelCode : undefined;
  return all
    .filter((l) => l.title || l.code === cur || l.code === t.value?.level)
    .slice(0, 6)
    .reverse()
    .map((l) => ({
      ...l,
      title: levelTitle(ladder.value, t.value?.company ?? '', t.value?.field ?? 'software-engineering', l.code),
      isCurrent: l.code === cur,
      isTarget: l.code === t.value?.level,
    }));
});

const dot = { red: 'bg-(--match-red)', yellow: 'bg-(--match-yellow)', green: 'bg-(--match-green)' } as const;
const confidenceLabel = { high: 'High confidence', medium: 'Medium confidence', low: 'Low confidence' } as const;

function seeMentors() {
  const s = toClose.value.length ? (gaps.value?.skills ?? []).filter((x) => x.rating !== 'green') : [];
  void router.push({
    path: '/mentors',
    query: {
      skills: s.map((x) => x.slug).join(','),
      company: t.value?.company,
      field: t.value?.field,
      level: t.value?.level,
    },
  });
}
</script>

<template>
  <OnboardingShell
    :step="3"
    :title="`Your gap to ${targetName}${ladder ? ` at ${ladder.name}` : ''}`"
    continue-label="See mentor courses"
    @back="router.push('/welcome/role')"
    @continue="seeMentors"
  >
    <template #caption>
      <p class="text-sm text-(--color-text-2)">
        <span v-if="placement" class="font-medium text-(--color-text-1)">{{ placement.companyName }} {{ placement.levelTitle }}</span>
        → {{ targetName }}
      </p>
    </template>

    <template #left>
      <div class="w-full max-w-[380px]">
        <p class="mb-5 text-sm font-medium text-(--color-text-2)">Your career track · {{ ladder?.name }}</p>
        <div class="flex flex-col gap-1.5">
          <div
            v-for="l in ladderRows"
            :key="l.code"
            class="relative flex h-14 items-center justify-between rounded-lg px-4 text-sm"
            :class="
              l.isTarget
                ? 'border border-dashed border-(--color-brand-2) bg-(--color-bg) text-(--color-brand-2)'
                : l.isCurrent
                  ? 'bg-(--color-brand-soft) text-(--color-text-1) font-semibold'
                  : 'bg-(--color-bg-soft) text-(--color-text-2)'
            "
          >
            <span class="font-semibold">{{ l.title || l.code }} <span class="font-normal opacity-70">· {{ l.code }}</span></span>
            <span v-if="l.isTarget" class="rounded-full bg-(--color-brand-2) px-2 py-0.5 text-[11px] font-medium text-white">Target</span>
            <span v-else-if="l.isCurrent" class="rounded-full bg-(--color-text-1) px-2 py-0.5 text-[11px] font-medium text-white">You are here</span>
          </div>
        </div>
      </div>
    </template>

    <!-- Placement -->
    <div v-if="placement" class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <p class="!m-0 text-[17px]">
        We place you at <span class="font-semibold">{{ placement.companyName }} {{ placement.levelTitle }} ({{ placement.levelCode }})</span>
      </p>
      <span class="rounded-full bg-[rgba(24,121,78,0.1)] px-2.5 py-0.5 text-xs font-medium text-(--match-green)">
        {{ confidenceLabel[placement.confidence] }}
      </span>
    </div>
    <p v-else class="!m-0 text-[15px] text-(--color-text-2)">
      No resume yet, so every skill shows as a gap.
      <RouterLink to="/welcome/profile" class="font-medium text-(--color-brand-2)">Add your resume</RouterLink>
    </p>

    <!-- Summary -->
    <div class="mt-6 grid grid-cols-3 gap-2">
      <div class="rounded-lg bg-[rgba(24,121,78,0.08)] px-4 py-3 text-(--match-green)">
        <p class="!m-0 text-2xl font-semibold leading-none tabular-nums">{{ counts.green }}</p>
        <p class="!m-0 mt-1.5 text-[13px] font-medium">Strong</p>
      </div>
      <div class="rounded-lg bg-[rgba(183,121,31,0.1)] px-4 py-3 text-(--match-yellow)">
        <p class="!m-0 text-2xl font-semibold leading-none tabular-nums">{{ counts.yellow }}</p>
        <p class="!m-0 mt-1.5 text-[13px] font-medium">Partial</p>
      </div>
      <div class="rounded-lg bg-[rgba(197,48,48,0.08)] px-4 py-3 text-(--match-red)">
        <p class="!m-0 text-2xl font-semibold leading-none tabular-nums">{{ counts.red }}</p>
        <p class="!m-0 mt-1.5 text-[13px] font-medium">Missing</p>
      </div>
    </div>
    <div class="mt-5">
      <div class="flex h-1.5 overflow-hidden rounded-full bg-(--color-divider)">
        <span class="bg-(--match-green)" :style="{ width: `${(counts.green / total) * 100}%` }" />
        <span class="bg-(--match-yellow)" :style="{ width: `${(counts.yellow / total) * 100}%` }" />
        <span class="bg-(--match-red)" :style="{ width: `${(counts.red / total) * 100}%` }" />
      </div>
      <p class="!m-0 mt-2 text-sm text-(--color-text-2)">
        <span class="font-semibold text-(--color-text-1)">{{ ready }}% ready</span> for {{ targetName }}
      </p>
    </div>

    <!-- What to close first -->
    <div class="mt-8">
      <div class="flex items-baseline justify-between">
        <p class="!m-0 text-sm font-semibold">What to close first</p>
        <RouterLink to="/target" class="text-[13px] font-medium text-(--color-brand-2)">See all skills</RouterLink>
      </div>
      <ul class="mt-1 divide-y divide-(--color-divider) p-0">
        <li v-for="s in toClose" :key="s.slug" class="flex list-none items-center gap-3 py-3">
          <span class="h-2 w-2 shrink-0 rounded-full" :class="dot[s.rating]" :aria-label="s.rating" />
          <div class="min-w-0 flex-1">
            <p class="!m-0 truncate text-sm font-medium">{{ s.name }}</p>
            <p class="!m-0 truncate text-[13px] text-(--color-text-3)">{{ s.evidence || 'Not found in your resume' }}</p>
          </div>
          <span class="shrink-0 text-[12px] text-(--color-text-3)">{{ s.category }}</span>
        </li>
        <li v-if="!toClose.length" class="list-none py-3 text-sm text-(--color-text-2)">No gaps found. You already cover this level.</li>
      </ul>
    </div>
  </OnboardingShell>
</template>
