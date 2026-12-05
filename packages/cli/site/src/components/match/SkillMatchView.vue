<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { useI18n } from '@/composables/useI18n';
import type { Domain, MatchRating, MatchV1, StateV1 } from '@/composables/useTopicData';
import { domainCounts, ratingOf, nextGaps } from './matchUtils';
import MatchBadge from './MatchBadge.vue';
import LessonPanel from './LessonPanel.vue';

const props = defineProps<{ state: StateV1; match: MatchV1 | null }>();

const { t } = useI18n();

const RATING_LABEL: Record<MatchRating | 'none', Parameters<typeof t>[0]> = {
  green: 'match.green',
  yellow: 'match.yellow',
  red: 'match.red',
  none: 'match.unrated',
};

const totals = computed(() => {
  const all = props.state.domains.flatMap((d) => d.concepts);
  const out = { green: 0, yellow: 0, red: 0, none: 0 };
  for (const c of all) out[ratingOf(props.match, c.slug)]++;
  return out;
});

const startHere = computed(() => (props.match ? nextGaps(props.state, props.match) : null));

const onboardingLink = computed(() => `/onboarding?topic=${encodeURIComponent(props.state.slug)}`);

/** One lesson open at a time, expanded in place. */
const open = ref<string | null>(null);

function toggle(slug: string) {
  open.value = open.value === slug ? null : slug;
}

async function openLesson(slug: string) {
  open.value = slug;
  await nextTick();
  document.getElementById(`lesson-${slug}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function counts(domain: Domain) {
  return domainCounts(props.match, domain);
}
</script>

<template>
  <!-- No match yet -->
  <div
    v-if="!match"
    class="rounded-xl border border-(--color-divider) bg-(--color-bg-soft) p-8 text-center"
  >
    <h2 class="!m-0 !border-0 !p-0 text-lg font-semibold text-text-1">
      {{ t('match.emptyTitle') }}
    </h2>
    <p class="mx-auto mt-2 max-w-md text-sm text-text-2">{{ t('match.emptyBody') }}</p>
    <router-link
      :to="onboardingLink"
      class="mt-5 inline-block rounded-lg bg-brand-2 px-4 py-2 text-sm font-medium text-white hover:bg-brand-1"
    >
      {{ t('match.getStarted') }}
    </router-link>
  </div>

  <div v-else>
    <!-- Summary -->
    <div class="rounded-xl border border-(--color-divider) bg-(--color-bg-soft) p-6">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="min-w-0">
          <h2 class="!m-0 !border-0 !p-0 text-lg font-semibold text-text-1">
            {{ t('match.title') }}
          </h2>
          <p v-if="match.currentLevel" class="mt-1 text-sm text-text-2">
            {{ t('match.currentLevel') }}: <strong>{{ match.currentLevel }}</strong>
            <template v-if="match.targetLevel">
              → {{ t('match.target') }}: <strong>{{ match.targetLevel }}</strong></template
            >
          </p>
          <p v-if="match.summary" class="mt-2 max-w-2xl text-sm text-text-2">
            {{ match.summary }}
          </p>
        </div>
        <router-link :to="onboardingLink" class="text-xs text-text-3 hover:text-brand-2">
          {{ t('match.update') }}
        </router-link>
      </div>

      <div class="mt-5 flex flex-wrap gap-2">
        <span
          v-for="r in ['green', 'yellow', 'red'] as const"
          :key="r"
          class="inline-flex items-center gap-2 rounded-full border border-(--color-divider) bg-(--color-bg) px-3 py-1 text-xs text-text-2"
        >
          <span class="h-2.5 w-2.5 rounded-full" :style="{ background: `var(--match-${r})` }" />
          <strong class="tabular-nums text-text-1">{{ totals[r] }}</strong>
          {{ t(RATING_LABEL[r]) }}
        </span>
      </div>

      <!-- Start here -->
      <div v-if="startHere && startHere.concepts.length > 0" class="mt-5">
        <p class="text-xs font-semibold uppercase tracking-wide text-text-2">
          {{ t('match.startHere') }} · {{ startHere.domain.name }}
        </p>
        <ul class="mt-2 flex flex-wrap gap-2">
          <li v-for="c in startHere.concepts" :key="c.slug">
            <button
              type="button"
              class="rounded-md border border-(--color-divider) bg-(--color-bg) px-2.5 py-1 text-sm text-text-1 hover:border-brand-2 cursor-pointer"
              @click="openLesson(c.slug)"
            >
              {{ c.name }}
            </button>
          </li>
        </ul>
      </div>
    </div>

    <!-- Promotions / domains -->
    <section v-for="d in state.domains" :key="d.slug" class="mt-8">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h3 class="!m-0 !border-0 !p-0 text-base font-semibold text-text-1">{{ d.name }}</h3>
        <span class="text-xs text-text-3 tabular-nums">
          {{ counts(d).red }} {{ t('match.gapsShort') }} · {{ counts(d).yellow }}
          {{ t('match.partialShort') }} · {{ counts(d).green }} {{ t('match.haveShort') }}
        </span>
      </div>

      <!-- Coverage bar -->
      <div
        class="mt-2 flex h-1.5 overflow-hidden rounded-full bg-(--color-divider)"
        aria-hidden="true"
      >
        <span
          v-for="r in ['green', 'yellow', 'red'] as const"
          :key="r"
          :style="{
            width: `${(counts(d)[r] / Math.max(d.concepts.length, 1)) * 100}%`,
            background: `var(--match-${r})`,
          }"
        />
      </div>

      <ul
        class="mt-3 divide-y divide-(--color-divider) overflow-hidden rounded-xl border border-(--color-divider)"
      >
        <li v-for="c in d.concepts" :id="`lesson-${c.slug}`" :key="c.slug" class="scroll-mt-6">
          <div class="flex items-start gap-3 px-4 py-3.5">
            <div class="min-w-0 flex-1">
              <p class="text-sm font-medium text-text-1">{{ c.name }}</p>
              <p v-if="match.concepts[c.slug]?.evidence" class="mt-0.5 text-xs text-text-2">
                {{ match.concepts[c.slug]?.evidence }}
              </p>
            </div>
            <MatchBadge :rating="ratingOf(match, c.slug)" />
            <button
              type="button"
              class="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer"
              :class="
                open === c.slug
                  ? 'bg-(--color-brand-soft) text-brand-1'
                  : 'text-brand-1 hover:bg-(--color-brand-soft)'
              "
              :aria-expanded="open === c.slug"
              :aria-controls="`lesson-panel-${c.slug}`"
              @click="toggle(c.slug)"
            >
              {{ ratingOf(match, c.slug) === 'green' ? t('lesson.review') : t('match.learn') }}
              <svg
                class="h-3.5 w-3.5 transition-transform duration-200"
                :class="open === c.slug ? 'rotate-180' : ''"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
          </div>
          <LessonPanel
            v-if="open === c.slug"
            :id="`lesson-panel-${c.slug}`"
            :topic-slug="state.slug"
            :concept="c"
            :rating="ratingOf(match, c.slug)"
            :evidence="match.concepts[c.slug]?.evidence"
          />
        </li>
      </ul>
    </section>
  </div>
</template>
