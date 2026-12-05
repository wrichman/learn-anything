<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from '@/composables/useI18n';
import catalog from '@/data/profiles.default.json';
import type { MentorCatalog } from '@/composables/useMentorMatch';

const props = defineProps<{ mentorId: string; courseId: string; lessonId: string }>();
const { t } = useI18n();

const mentor = computed(() => (catalog as MentorCatalog).users.find((user) => user.id === props.mentorId));
const course = computed(() => mentor.value?.courses.find((item) => item.id === props.courseId));
const lesson = computed(() => course.value?.lessons.find((item) => item.id === props.lessonId));
</script>

<template>
  <main class="mx-auto max-w-3xl px-4 py-8 sm:px-6">
    <RouterLink :to="{ name: 'mentors' }" class="text-sm font-medium text-text-2">
      ← {{ t('mentorLesson.back') }}
    </RouterLink>

    <article v-if="mentor && course && lesson" class="mt-6 space-y-6">
      <header>
        <p class="text-sm font-medium text-text-2">{{ course.title }} · {{ mentor.name }}</p>
        <h1 class="mt-2 text-3xl font-bold text-text-1">{{ lesson.title }}</h1>
        <p v-if="course.summary" class="mt-3 text-text-2">{{ course.summary }}</p>
        <p class="mt-2 text-sm text-text-3">{{ t('mentors.sampleHint') }}</p>
      </header>

      <section class="rounded-xl border border-(--color-divider) p-5">
        <h2 class="text-lg font-semibold text-text-1">{{ t('mentorLesson.practice') }}</h2>
        <p class="mt-2 text-text-2">{{ t('mentorLesson.exercise').replace('{lesson}', lesson.title) }}</p>
        <p class="mt-3 text-text-2">{{ t('mentorLesson.reflection') }}</p>
      </section>

      <section v-if="lesson.skills.length">
        <h2 class="text-lg font-semibold text-text-1">{{ t('mentorLesson.skills') }}</h2>
        <ul class="mt-2 flex list-none flex-wrap gap-2 p-0">
          <li v-for="skill in lesson.skills" :key="skill" class="rounded-full bg-(--color-bg-soft) px-3 py-1 text-sm text-text-2">
            {{ skill.replaceAll('-', ' ') }}
          </li>
        </ul>
      </section>

      <nav :aria-label="t('mentorLesson.courseLessons')">
        <h2 class="text-lg font-semibold text-text-1">{{ t('mentorLesson.courseLessons') }}</h2>
        <ol class="mt-2 space-y-1">
          <li v-for="item in course.lessons" :key="item.id">
            <RouterLink
              :to="{ name: 'mentor-lesson', params: { mentorId, courseId, lessonId: item.id } }"
              class="text-text-2 underline"
            >
              {{ item.title }}
            </RouterLink>
          </li>
        </ol>
      </nav>
    </article>
    <h1 v-else class="mt-6 text-2xl font-semibold text-text-1">{{ t('mentorLesson.missing') }}</h1>
  </main>
</template>
