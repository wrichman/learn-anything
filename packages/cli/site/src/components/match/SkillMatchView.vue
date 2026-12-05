<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from '@/composables/useI18n';
import type { Domain, MatchV1, StateV1 } from '@/composables/useTopicData';
import { baseRatingOf, domainCounts, ratingOf, nextGaps, targetGapProgress } from './matchUtils';
import { improvedByLearning } from './gapProgress';
import GapProgressBar from './GapProgressBar.vue';
import MatchBadge from './MatchBadge.vue';
import LessonPanel from './LessonPanel.vue';
import CourseVideo from './CourseVideo.vue';
import CompanyLogo from '@/components/career/CompanyLogo.vue';
import CourseCommands from './CourseCommands.vue';
import GapMentorMatches from '@/components/mentors/GapMentorMatches.vue';
import { useCareerLevels } from '@/composables/useCareerLevels';
import { useLessonFocus } from '@/composables/useLessonFocus';
import { useCertifications } from '@/composables/useCertifications';
import CertifiedCheck from '@/components/certify/CertifiedCheck.vue';
import AvatarGroup from '@/components/certify/AvatarGroup.vue';
import CourseCertification from '@/components/certify/CourseCertification.vue';

const props = defineProps<{ state: StateV1; match: MatchV1 | null }>();

const { t } = useI18n();

const totals = computed(() => {
  const all = props.state.domains.flatMap((d) => d.concepts);
  const out = { green: 0, yellow: 0, red: 0, none: 0 };
  for (const c of all) out[ratingOf(props.match, c)]++;
  return out;
});

const { data: careerData } = useCareerLevels();
const { course: courseCert, lesson: lessonCert } = useCertifications();
/** The career ladder that links to this course (for its name and intro video). */
const company = computed(
  () => careerData.value?.companies.find((c) => c.courseTopic === props.state.slug) ?? null,
);

const lessonCount = computed(() => props.state.domains.reduce((n, d) => n + d.concepts.length, 0));
/** Share of lessons mastered. */
const progress = computed(() => {
  const all = props.state.domains.flatMap((d) => d.concepts);
  return all.length ? all.filter((c) => c.status === 'mastered').length / all.length : 0;
});
const matchedOn = computed(() => {
  const d = props.match?.created ? new Date(`${props.match.created}T00:00:00`) : null;
  return d && !isNaN(+d)
    ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    : '';
});

async function openChapter(slug: string) {
  await nextTick();
  document
    .getElementById(`chapter-${slug}`)
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const startHere = computed(() => (props.match ? nextGaps(props.state, props.match) : null));

/** Who the mentor lessons are filtered for: this course's company and the learner's target level. */
const mentorTarget = computed(() => ({
  company: company.value?.slug,
  level: props.match?.targetLevel,
}));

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

/* Lessons opened from the sidebar outline. */
const { focus } = useLessonFocus();
watch(
  focus,
  (f) => {
    if (f && f.topic === props.state.slug) void openLesson(f.concept);
  },
  { immediate: true },
);

/** Course-wide commands (review, status, knowledge map) start collapsed. */
const courseOpen = ref(false);

function counts(domain: Domain) {
  return domainCounts(props.match, domain);
}

/** Gaps toward the target level that learning has closed. */
const gapProgress = computed(() =>
  props.match ? targetGapProgress(props.state, props.match) : null,
);

/**
 * Lessons whose rating just went up while the page was open (the /learn
 * commands write state.json, and the page reloads it). They glow for a moment.
 */
const justImproved = ref(new Set<string>());
let glowTimer: ReturnType<typeof setTimeout> | undefined;
const RANK = { none: 0, red: 1, yellow: 2, green: 3 } as const;
watch(
  () =>
    Object.fromEntries(
      props.state.domains.flatMap((d) => d.concepts.map((c) => [c.slug, ratingOf(props.match, c)])),
    ) as Record<string, keyof typeof RANK>,
  (now, before) => {
    if (!before) return;
    const up = Object.keys(now).filter((k) => before[k] && RANK[now[k]] > RANK[before[k]]);
    if (up.length === 0) return;
    justImproved.value = new Set(up);
    clearTimeout(glowTimer);
    glowTimer = setTimeout(() => (justImproved.value = new Set()), 2600);
  },
);
onBeforeUnmount(() => clearTimeout(glowTimer));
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
    <!-- Watch-page header: video, title, channel row, description -->
    <div class="-mx-6 -mt-10 bg-black lg:-mx-10">
      <CourseVideo
        theater
        :video="company?.courseVideo"
        :fallback-title="state.topic"
        :progress="progress"
      />
    </div>

    <div class="mx-auto max-w-6xl">
      <div class="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h1 class="!m-0 !border-0 !p-0 text-xl font-bold leading-snug text-text-1 sm:text-2xl">
          {{ state.topic }} · {{ t('match.title') }}
          <CertifiedCheck
            v-if="courseCert(state.slug).certified"
            :size="20"
            :label="t('certify.courseCertified')"
            class="align-[-3px]"
          />
        </h1>
        <!-- Ratings: Already have n | Partial n | Gap n -->
        <div class="flex shrink-0 items-center gap-2 text-sm">
          <template v-for="(r, i) in ['green', 'yellow', 'red'] as const" :key="r">
            <span v-if="i > 0" class="text-(--color-nav-icon) select-none" aria-hidden="true"
              >|</span
            >
            <span class="inline-flex items-center gap-1">
              <MatchBadge :rating="r" size="sm" />
              <span class="font-medium tabular-nums text-text-1">{{ totals[r] }}</span>
            </span>
          </template>
        </div>
      </div>

      <div class="mt-3 flex flex-wrap items-center gap-3">
        <CompanyLogo :company="company" :name="state.topic" size="lg" />
        <div class="min-w-0">
          <p class="text-sm font-semibold text-text-1">{{ company?.name ?? state.topic }}</p>
          <p class="text-xs text-text-3">
            {{ t('video.channelLine').replace('{n}', String(lessonCount)) }}
          </p>
        </div>
        <router-link
          :to="onboardingLink"
          class="ml-1 rounded-full bg-neutral-950 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200"
        >
          {{ t('match.update') }}
        </router-link>
        <CourseCertification :topic="state.slug" inline class="ml-1" />
      </div>

      <!-- Description box -->
      <div class="mt-4 rounded-xl bg-(--color-bg-soft) p-4 text-sm text-text-1">
        <p class="font-semibold">
          <template v-if="match.currentLevel">
            {{ t('match.currentLevel') }} {{ match.currentLevel }}
            <template v-if="match.targetLevel"> → {{ match.targetLevel }}</template>
            ·
          </template>
          {{ t('video.complete').replace('{n}', String(Math.round(progress * 100))) }} ·
          {{ t('video.matched') }} {{ matchedOn }}
        </p>
        <GapProgressBar
          v-if="gapProgress && gapProgress.gaps > 0"
          :progress="gapProgress"
          :target="match.targetLevel"
          class="mt-3 max-w-[75ch]"
        />
        <p v-if="match.summary" class="mt-2 max-w-[75ch] whitespace-pre-line text-text-1">
          {{ match.summary }}
        </p>

        <!-- Start here, as hashtag links -->
        <p v-if="startHere && startHere.concepts.length > 0" class="mt-3">
          <span class="text-text-2">{{ t('match.startHere') }} · {{ startHere.domain.name }}:</span>
          <button
            v-for="c in startHere.concepts"
            :key="c.slug"
            type="button"
            class="ml-2 font-medium text-[#065fd4] hover:underline dark:text-[#3ea6ff] cursor-pointer"
            @click="openLesson(c.slug)"
          >
            #{{ c.name.replace(/[^\p{L}\p{N}]+/gu, '') }}
          </button>
        </p>

        <!-- Chapters: one per promotion -->
        <p class="mt-5 font-semibold">{{ t('video.chapters') }}</p>
        <ul class="mt-2 grid gap-2 sm:grid-cols-2">
          <li v-for="d in state.domains" :key="d.slug">
            <button
              type="button"
              class="flex w-full items-center gap-3 rounded-lg bg-(--color-bg) p-2 text-left hover:ring-1 hover:ring-(--color-divider) cursor-pointer"
              @click="openChapter(d.slug)"
            >
              <span
                class="flex h-12 w-20 shrink-0 flex-col items-center justify-center rounded-md bg-neutral-900 text-xs font-semibold text-white"
              >
                {{ d.name.split(':')[0] }}
                <span class="mt-1 flex h-1 w-14 overflow-hidden rounded-full bg-white/20">
                  <span
                    v-for="r in ['green', 'yellow', 'red'] as const"
                    :key="r"
                    :style="{
                      width: `${(counts(d)[r] / Math.max(d.concepts.length, 1)) * 100}%`,
                      background: `var(--match-${r}-badge)`,
                    }"
                  />
                </span>
              </span>
              <span class="min-w-0">
                <span class="block truncate text-sm font-medium text-text-1">
                  {{ d.name.split(':').slice(1).join(':').trim() || d.name }}
                </span>
                <span class="block text-xs tabular-nums text-text-3">
                  {{ counts(d).red }} {{ t('match.gapsShort') }} · {{ counts(d).yellow }}
                  {{ t('match.partialShort') }} · {{ counts(d).green }} {{ t('match.haveShort') }}
                </span>
              </span>
            </button>
          </li>
        </ul>
      </div>

      <!-- Course-wide commands: review, status, topic (collapsed by default) -->
      <div class="mt-6 overflow-hidden rounded-2xl border border-(--color-divider)">
        <button
          type="button"
          class="flex w-full items-center gap-3 px-5 py-4 text-left hover:bg-(--color-bg-soft) cursor-pointer"
          :aria-expanded="courseOpen"
          aria-controls="course-commands"
          @click="courseOpen = !courseOpen"
        >
          <span class="min-w-0 flex-1">
            <span class="block text-sm font-semibold text-text-1">{{ t('course.title') }}</span>
            <span class="block text-xs text-text-3">{{ t('course.subtitle') }}</span>
          </span>
          <svg
            class="h-4 w-4 shrink-0 text-text-2 transition-transform duration-200"
            :class="courseOpen ? 'rotate-180' : ''"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            aria-hidden="true"
          >
            <path d="M6 9l6 6 6-6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
        <CourseCommands v-if="courseOpen" id="course-commands" :topic-slug="state.slug" />
      </div>

      <!-- Promotions / domains -->
      <section
        v-for="d in state.domains"
        :id="`chapter-${d.slug}`"
        :key="d.slug"
        class="mt-8 scroll-mt-6"
      >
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
                <p class="text-sm font-medium text-text-1">
                  {{ c.name }}
                  <CertifiedCheck
                    v-if="lessonCert(state.slug, c.slug).certified"
                    :size="14"
                    :label="t('certify.lessonCertified')"
                    class="ml-0.5 align-[-2px]"
                  />
                </p>
                <p v-if="match.concepts[c.slug]?.evidence" class="mt-0.5 text-xs text-text-2">
                  {{ match.concepts[c.slug]?.evidence }}
                </p>
              </div>
              <AvatarGroup
                v-if="lessonCert(state.slug, c.slug).learners.length > 0"
                :people="lessonCert(state.slug, c.slug).learners"
                :max="3"
                size="xs"
                :label="t('certify.learners')"
                class="hidden shrink-0 self-center sm:inline-flex"
              />
              <span
                v-if="improvedByLearning(baseRatingOf(match, c.slug), c)"
                class="mt-1 shrink-0 text-[11px] text-text-3 whitespace-nowrap"
                :title="t('progress.wasTitle')"
              >
                {{ t('progress.was') }}
                {{ t(`match.${baseRatingOf(match, c.slug)}` as 'match.red') }} →
              </span>
              <MatchBadge
                :rating="ratingOf(match, c)"
                :class="justImproved.has(c.slug) ? 'gap-glow' : ''"
              />
              <button
                type="button"
                class="inline-flex shrink-0 items-center gap-1 rounded-full bg-neutral-950 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 cursor-pointer"
                :aria-expanded="open === c.slug"
                :aria-controls="`lesson-panel-${c.slug}`"
                @click="toggle(c.slug)"
              >
                {{ ratingOf(match, c) === 'green' ? t('lesson.review') : t('match.learn') }}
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
              :rating="baseRatingOf(match, c.slug)"
              :evidence="match.concepts[c.slug]?.evidence"
            />
            <GapMentorMatches
              v-if="ratingOf(match, c.slug) === 'red' || ratingOf(match, c.slug) === 'yellow'"
              class="px-4 pb-4"
              :skill="{
                slug: c.slug,
                name: c.name,
                rating: ratingOf(match, c.slug) as 'red' | 'yellow',
              }"
              :target="mentorTarget"
            />
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* A lesson's badge glows briefly when learning lifts its rating. */
.gap-glow {
  animation: gap-glow 2.4s ease-out;
}
@keyframes gap-glow {
  0% {
    transform: scale(1);
    box-shadow: 0 0 0 0 var(--match-green);
  }
  15% {
    transform: scale(1.18);
  }
  40% {
    transform: scale(1);
    box-shadow: 0 0 0 8px transparent;
  }
  100% {
    box-shadow: 0 0 0 0 transparent;
  }
}
@media (prefers-reduced-motion: reduce) {
  .gap-glow {
    animation: none;
  }
}
</style>
