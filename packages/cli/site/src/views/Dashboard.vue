<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from '@/composables/useI18n';
import { listAllTopics } from '@/composables/useTopicData';
import { useDashboardStats } from '@/components/stats/useDashboardStats';
import StatsHero from '@/components/stats/StatsHero.vue';
import StatsSummary from '@/components/stats/StatsSummary.vue';
import ReviewPanel from '@/components/review/ReviewPanel.vue';
import { useReviewItems } from '@/components/review/useReview';
import TopicPoster from '@/components/dashboard/TopicPoster.vue';
import { useCareerLevels } from '@/composables/useCareerLevels';
import { smtpCourses } from '@/data/smtpCourses';

const router = useRouter();
const { t } = useI18n();
const topics = computed(() => listAllTopics());
const reviewItems = useReviewItems(8);
const stats = useDashboardStats();
const { data: career } = useCareerLevels();

/** The career ladder a course belongs to, for its logo and colour. */
function companyFor(slug: string) {
  return career.value.companies.find((c) => c.courseTopic === slug) ?? null;
}

/** Career courses first, then the rest; most progress first within each. */
const ordered = computed(() =>
  [...topics.value].sort(
    (a, b) =>
      Number(!!companyFor(b.slug)) - Number(!!companyFor(a.slug)) || b.percentage - a.percentage,
  ),
);

function goToTopic(slug: string) {
  router.push(`/topics/${slug}`);
}
</script>

<template>
  <div class="w-full">
    <!-- Page header (Untitled UI) -->
    <header class="mb-8">
      <h1
        class="!m-0 !border-0 !p-0 text-2xl font-semibold tracking-[-0.02em] text-text-1 sm:text-3xl"
      >
        {{ t('dashboard.title') }}
      </h1>
      <p class="mt-1 text-base text-text-2">{{ t('dashboard.subtitle') }}</p>
    </header>

    <section class="mt-8 mb-10" aria-labelledby="dashboard-courses">
      <h2 id="dashboard-courses" class="text-xl font-semibold text-text-1">{{ t('dashboard.practiceCourses') }}</h2>
      <div class="mt-4 grid max-w-3xl gap-4 sm:grid-cols-2">
        <article
          v-for="course in smtpCourses"
          :key="course.id"
          class="flex flex-col rounded-xl border border-(--color-divider) bg-(--color-bg-soft) p-5"
        >
          <h3 class="text-base font-semibold text-text-1">{{ course.title }}</h3>
          <p class="mt-2 mb-4 text-sm text-text-2">{{ course.description }}</p>
          <RouterLink
            :to="{ name: 'smtp-courses', params: { courseId: course.id, exerciseId: course.exercises[0]?.id } }"
            :aria-label="t('dashboard.startCourseNamed').replace('{course}', course.title)"
            class="mt-auto inline-flex self-start rounded-lg bg-neutral-950 px-4 py-2 text-sm font-medium text-white dark:bg-white dark:text-neutral-950"
          >
            {{ t('dashboard.startCourse') }} →
          </RouterLink>
        </article>
      </div>
    </section>

    <template v-if="topics.length > 0">
      <!-- Courses: one row, like a streaming shelf -->
      <section class="mb-10" :aria-label="t('dashboard.courses')">
        <div class="mb-4 flex items-baseline gap-2">
          <h2 class="!m-0 !border-0 !p-0 text-lg font-semibold text-text-1">
            {{ t('dashboard.courses') }}
          </h2>
          <span class="text-sm tabular-nums text-text-3">{{ topics.length }}</span>
        </div>
        <div
          class="-mx-1 grid snap-x snap-mandatory auto-cols-[minmax(240px,1fr)] grid-flow-col gap-5 overflow-x-auto px-1 pt-1 pb-3"
        >
          <div v-for="topic in ordered" :key="topic.slug" class="snap-start">
            <TopicPoster
              :topic="topic"
              :company="companyFor(topic.slug)"
              @open="goToTopic(topic.slug)"
            />
          </div>
        </div>
      </section>

      <!-- Progress, then suggested review, both full width -->
      <div class="flex flex-col gap-10">
        <section class="min-w-0 flex-1" :aria-label="t('dashboard.progress')">
          <h2 class="!m-0 !mb-4 !border-0 !p-0 text-lg font-semibold text-text-1">
            {{ t('dashboard.progress') }}
          </h2>
          <div
            class="overflow-hidden rounded-xl border border-(--color-divider) bg-(--color-bg) shadow-xs"
          >
            <StatsHero :stats="stats" />
            <div class="border-t border-(--color-divider)">
              <StatsSummary :stats="stats" />
            </div>
          </div>
        </section>

        <section v-if="reviewItems.length > 0">
          <ReviewPanel />
        </section>
      </div>
    </template>
  </div>
</template>
