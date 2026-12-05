<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue';
import { useI18n, type I18nKey } from '@/composables/useI18n';
import {
  loadTopicFiles,
  loadFileContent,
  getDataVersion,
  type Concept,
} from '@/composables/useTopicData';
import { renderMarkdown } from '@/utils/markdown';
import { lessonFiles, lessonPlan, type LessonStep } from './lessonFiles';
import type { RatingOrNone } from './matchUtils';

const props = defineProps<{
  topicSlug: string;
  concept: Concept;
  rating: RatingOrNone;
  evidence?: string;
}>();

const { t } = useI18n();

/** Provided by App: open a quiz deck in the quiz modal / a file in the content viewer. */
const openQuiz = inject<(quiz: { path: string }) => void>('openQuiz', () => {});
const openFile = inject<(path: string, sourceTab: 'topics' | 'exercises') => void>(
  'openTopicFile',
  () => {},
);

const files = computed(() => {
  void getDataVersion();
  return lessonFiles(loadTopicFiles(props.topicSlug), props.concept);
});

const plan = computed(() => lessonPlan(props.rating));

function done(step: LessonStep): boolean {
  if (step === 'learn') return files.value.sessions.length > 0 || props.concept.explain_count > 0;
  if (step === 'practice')
    return files.value.exercises.length > 0 || props.concept.practice_count > 0;
  return files.value.quizzes.length > 0;
}

const STEP_TITLE: Record<LessonStep, I18nKey> = {
  learn: 'lesson.learnTitle',
  practice: 'lesson.practiceTitle',
  quiz: 'lesson.quizTitle',
};
const STEP_BODY: Record<LessonStep, I18nKey> = {
  learn: 'lesson.learnBody',
  practice: 'lesson.practiceBody',
  quiz: 'lesson.quizBody',
};

function title(step: LessonStep): string {
  if (step === 'learn' && props.rating === 'yellow') return t('lesson.refreshTitle');
  if (step === 'quiz' && props.rating === 'green') return t('lesson.confirmTitle');
  return t(STEP_TITLE[step]);
}

/** Learn Anything slash command for a step. */
function command(step: LessonStep): string {
  return `/learn:${step === 'learn' ? 'explain' : step} ${props.concept.name}`;
}

const copied = ref<LessonStep | null>(null);
async function copy(step: LessonStep) {
  try {
    await navigator.clipboard.writeText(command(step));
    copied.value = step;
    setTimeout(() => (copied.value = null), 1500);
  } catch {
    copied.value = null;
  }
}

/* --- Inline lesson notes (latest explain session) --- */

const notesOpen = ref(false);
const notesHtml = ref('');
const notesLoading = ref(false);

watch(
  () => [notesOpen.value, files.value.sessions[0]] as const,
  async ([open, path]) => {
    if (!open || !path) return;
    notesLoading.value = true;
    const md = await loadFileContent(`/topics/${props.topicSlug}/${path}`);
    notesHtml.value = md ? renderMarkdown(md) : '';
    notesLoading.value = false;
  },
);

function startQuiz() {
  const latest = files.value.quizzes[0];
  if (latest) openQuiz({ path: latest.replace(/^quizzes\//, '') });
}

function openExercise(path: string) {
  openFile(`/topics/${props.topicSlug}/${path}`, 'exercises');
}

const STATUS_KEY: Record<Concept['status'], I18nKey> = {
  mastered: 'status.mastered',
  in_progress: 'status.inProgress',
  needs_practice: 'status.needsPractice',
  unexplored: 'status.unexplored',
};
</script>

<template>
  <div class="border-t border-(--color-divider) bg-(--color-bg-soft) px-4 pb-5 pt-4 sm:px-6">
    <!-- What & why -->
    <div class="grid gap-4 sm:grid-cols-2">
      <div v-if="concept.details.length > 0">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-text-3">
          {{ t('lesson.covers') }}
        </p>
        <ul class="mt-1.5 space-y-1">
          <li
            v-for="d in concept.details"
            :key="d"
            class="flex gap-2 text-sm text-text-2 before:mt-2 before:h-1 before:w-1 before:shrink-0 before:rounded-full before:bg-text-3"
          >
            {{ d }}
          </li>
        </ul>
      </div>
      <div v-if="evidence">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-text-3">
          {{ t('lesson.why') }}
        </p>
        <p class="mt-1.5 text-sm text-text-2">{{ evidence }}</p>
      </div>
    </div>

    <!-- Steps -->
    <p class="mt-5 text-[11px] font-semibold uppercase tracking-wide text-text-3">
      {{ t(`lesson.plan.${rating === 'none' ? 'red' : rating}`) }}
    </p>
    <ol class="mt-2 space-y-2">
      <li
        v-for="(p, n) in plan"
        :key="p.step"
        class="rounded-xl border border-(--color-divider) bg-(--color-bg) p-4"
        :class="p.optional ? 'opacity-80' : ''"
      >
        <div class="flex items-start gap-3">
          <span
            class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
            :class="
              done(p.step)
                ? 'bg-(--match-green-badge) text-white'
                : 'bg-(--color-bg-soft) text-text-2 ring-1 ring-(--color-divider)'
            "
          >
            <svg
              v-if="done(p.step)"
              class="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="3"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            <template v-else>{{ n + 1 }}</template>
          </span>

          <div class="min-w-0 flex-1">
            <p class="text-sm font-semibold text-text-1">
              {{ title(p.step) }}
              <span v-if="p.optional" class="ml-1 text-xs font-normal text-text-3">
                {{ t('lesson.optional') }}
              </span>
            </p>
            <p class="mt-0.5 text-xs text-text-2">{{ t(STEP_BODY[p.step]) }}</p>

            <!-- Existing material -->
            <div class="mt-3 flex flex-wrap items-center gap-2">
              <button
                v-if="p.step === 'learn' && files.sessions.length > 0"
                type="button"
                class="rounded-lg bg-brand-2 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-1 cursor-pointer"
                :aria-expanded="notesOpen"
                @click="notesOpen = !notesOpen"
              >
                {{ notesOpen ? t('lesson.hideNotes') : t('lesson.readNotes') }}
              </button>
              <button
                v-for="ex in p.step === 'practice' ? files.exercises.slice(0, 3) : []"
                :key="ex"
                type="button"
                class="max-w-56 truncate rounded-lg border border-(--color-divider) px-3 py-1.5 text-xs text-text-1 hover:border-brand-2 cursor-pointer"
                @click="openExercise(ex)"
              >
                {{ ex.split('/').pop() }}
              </button>
              <button
                v-if="p.step === 'quiz' && files.quizzes.length > 0"
                type="button"
                class="rounded-lg bg-brand-2 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-1 cursor-pointer"
                @click="startQuiz"
              >
                {{ t('lesson.startQuiz') }}
              </button>

              <!-- Generate / continue with the AI tutor -->
              <button
                type="button"
                class="inline-flex max-w-full items-center gap-2 rounded-lg border border-(--color-divider) bg-(--color-bg-soft) px-3 py-1.5 text-xs text-text-1 hover:border-brand-2 cursor-pointer"
                :title="t('lesson.runHint')"
                @click="copy(p.step)"
              >
                <code class="truncate">{{ command(p.step) }}</code>
                <span class="shrink-0 font-medium text-brand-1">
                  {{ copied === p.step ? t('match.copied') : t('onboarding.copy') }}
                </span>
              </button>
            </div>

            <!-- Inline notes -->
            <div
              v-if="p.step === 'learn' && notesOpen"
              class="mt-3 max-h-96 overflow-y-auto rounded-lg border border-(--color-divider) p-4"
            >
              <p v-if="notesLoading" class="text-xs text-text-3">{{ t('lesson.loading') }}</p>
              <!-- eslint-disable-next-line vue/no-v-html -- renderMarkdown sanitizes with DOMPurify -->
              <div v-else class="prose-content text-sm" v-html="notesHtml" />
            </div>
          </div>
        </div>
      </li>
    </ol>

    <!-- Progress -->
    <div class="mt-4 flex flex-wrap items-center gap-3 text-xs text-text-2">
      <span>{{ t(STATUS_KEY[concept.status]) }}</span>
      <div class="h-1.5 w-32 overflow-hidden rounded-full bg-(--color-divider)">
        <div
          class="h-full rounded-full bg-mastered"
          :style="{ width: `${Math.round(concept.confidence * 100)}%` }"
        />
      </div>
      <span class="tabular-nums">{{ Math.round(concept.confidence * 100) }}%</span>
      <span class="text-text-3">· {{ t('lesson.runHint') }}</span>
    </div>
  </div>
</template>
