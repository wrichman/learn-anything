<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from '@/composables/useI18n';
import { initials, lessonCommand, type LessonMatch } from '@/composables/useMentorMatch';

const props = defineProps<{ match: LessonMatch }>();

const { t } = useI18n();

/** Lessons run through /learn:explain, like the course's own lessons. */
const copied = ref(false);
async function start() {
  try {
    await navigator.clipboard.writeText(lessonCommand(props.match));
    copied.value = true;
    setTimeout(() => (copied.value = false), 1500);
  } catch {
    /* clipboard blocked: the command is still shown in the title */
  }
}

/** Stable avatar colour per mentor. */
const COLORS = ['#2b6cb0', '#2f855a', '#b7791f', '#6b46c1', '#c53030', '#2c7a7b', '#b83280'];
function colorFor(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length]!;
}
</script>

<template>
  <article
    class="flex h-full flex-col rounded-xl border border-(--color-divider) bg-(--color-bg) p-4"
  >
    <!-- Primary: the lesson -->
    <p class="text-xs font-medium uppercase tracking-wide text-text-3">
      {{ match.course.title }}
    </p>
    <h4 class="!m-0 !mt-1 !border-0 !p-0 text-sm font-semibold leading-snug text-text-1">
      {{ match.lesson.title }}
    </h4>
    <p v-if="match.lesson.minutes" class="mt-1 text-xs tabular-nums text-text-3">
      {{ t('mentors.minutes').replace('{n}', String(match.lesson.minutes)) }}
    </p>

    <!-- Mentor -->
    <div class="mt-3 flex items-center gap-2.5">
      <span
        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
        :style="{ background: colorFor(match.mentor.id) }"
        aria-hidden="true"
      >
        {{ initials(match.mentor.name) }}
      </span>
      <div class="min-w-0 text-xs">
        <p class="truncate font-medium text-text-1">{{ match.mentor.name }}</p>
        <p class="truncate text-text-3">
          {{ match.mentor.companyName ?? match.mentor.company }} {{ match.mentor.level }}
          <template v-if="match.mentor.title"> · {{ match.mentor.title }}</template>
          <template v-if="match.mentor.team"> · {{ match.mentor.team }}</template>
        </p>
      </div>
    </div>

    <div class="mt-auto flex items-center gap-2 pt-4">
      <button
        type="button"
        class="rounded-full bg-neutral-950 px-3 py-1 text-xs font-medium text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 cursor-pointer"
        :title="lessonCommand(match)"
        @click="start"
      >
        {{ copied ? t('match.copied') : t('mentors.startLesson') }}
      </button>
      <a
        v-if="match.mentor.bookingUrl"
        :href="match.mentor.bookingUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="rounded-full border border-(--color-divider) px-3 py-1 text-xs font-medium text-text-2 hover:bg-(--color-bg-soft)"
      >
        {{ t('mentors.book') }}
      </a>
      <span
        class="ml-auto rounded bg-(--color-bg-soft) px-1.5 py-0.5 text-[10px] text-text-3"
        :title="t('mentors.sampleHint')"
      >
        {{ t('mentors.sample') }}
      </span>
    </div>
  </article>
</template>
