<script setup lang="ts">
import { computed, inject, ref, watch } from 'vue';
import { useI18n, type I18nKey } from '@/composables/useI18n';
import { loadTopicFiles, getDataVersion, type Concept } from '@/composables/useTopicData';
import { fetchQuizDeck } from '@/components/quiz/quizApi';
import type { QuizDeck, QuestionType } from '@/components/quiz/types';
import MarkdownFile from './MarkdownFile.vue';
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

/** Done = the learner actually did it (state.json), not just that material exists. */
function done(step: LessonStep): boolean {
  if (step === 'learn') return props.concept.explain_count > 0;
  if (step === 'practice') return props.concept.practice_count > 0;
  return false;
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

/* --- Command output under each step --- */

const topicPath = (rel: string) => `/topics/${props.topicSlug}/${rel}`;

const notesPath = computed(() => files.value.sessions[0]);
/** The exercise brief (README.md), plus any other files (starter code, practice sessions). */
const exerciseReadme = computed(() =>
  files.value.exercises.find((p) => /(^|\/)readme\.md$/i.test(p)),
);
const exerciseExtras = computed(() =>
  files.value.exercises.filter((p) => p !== exerciseReadme.value),
);

function hasOutput(step: LessonStep): boolean {
  if (step === 'learn') return !!notesPath.value;
  if (step === 'practice') return files.value.exercises.length > 0;
  return files.value.quizzes.length > 0;
}

/** First required step starts open, the rest collapsed. */
const open = ref<Set<LessonStep>>(new Set());
watch(
  () => props.concept.slug,
  () => {
    const first = plan.value.find((p) => !p.optional)?.step;
    open.value = new Set(first ? [first] : []);
  },
  { immediate: true },
);
function toggle(step: LessonStep) {
  const next = new Set(open.value);
  if (next.has(step)) next.delete(step);
  else next.add(step);
  open.value = next;
}

/* Quiz deck summary: question count and types, no answers. */
const deck = ref<QuizDeck | null>(null);
watch(
  () => [open.value.has('quiz'), files.value.quizzes[0]] as const,
  async ([isOpen, path]) => {
    if (!isOpen || !path || deck.value?.concept_slug === props.concept.slug) return;
    try {
      deck.value = await fetchQuizDeck(props.topicSlug, path.replace(/^quizzes\//, ''));
    } catch {
      deck.value = null;
    }
  },
  { immediate: true },
);

const TYPE_KEY: Record<QuestionType, I18nKey> = {
  multiple_choice: 'lesson.qtype.multiple_choice',
  multi_select: 'lesson.qtype.multi_select',
  true_false: 'lesson.qtype.true_false',
  fill_in_blank: 'lesson.qtype.fill_in_blank',
  error_correction: 'lesson.qtype.error_correction',
};
const deckTypes = computed(() => {
  const counts = new Map<QuestionType, number>();
  for (const q of deck.value?.questions ?? []) counts.set(q.type, (counts.get(q.type) ?? 0) + 1);
  return [...counts].map(([type, n]) => `${n} ${t(TYPE_KEY[type])}`);
});

function startQuiz() {
  const latest = files.value.quizzes[0];
  if (latest) openQuiz({ path: latest.replace(/^quizzes\//, '') });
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

            <!-- Command -->
            <div class="mt-3 flex flex-wrap items-center gap-2">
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
              <button
                v-if="hasOutput(p.step)"
                type="button"
                class="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-text-2 hover:text-text-1 cursor-pointer"
                :aria-expanded="open.has(p.step)"
                @click="toggle(p.step)"
              >
                {{ open.has(p.step) ? t('lesson.hideOutput') : t('lesson.showOutput') }}
                <svg
                  class="h-3.5 w-3.5 transition-transform"
                  :class="open.has(p.step) ? 'rotate-180' : ''"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.5"
                  aria-hidden="true"
                >
                  <path d="M6 9l6 6 6-6" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
              <span v-else class="text-xs text-text-3">{{ t('lesson.noOutput') }}</span>
            </div>

            <!-- Output -->
            <div
              v-if="hasOutput(p.step) && open.has(p.step)"
              class="mt-3 overflow-hidden rounded-lg border border-(--color-divider)"
            >
              <div
                class="flex items-center gap-2 border-b border-(--color-divider) bg-(--color-bg-soft) px-3 py-1.5 text-[11px] font-medium text-text-3"
              >
                <span
                  class="h-1.5 w-1.5 rounded-full bg-(--match-green-badge)"
                  aria-hidden="true"
                />
                {{ t('lesson.output') }}
              </div>

              <!-- explain: lesson notes -->
              <div v-if="p.step === 'learn' && notesPath" class="max-h-[32rem] overflow-y-auto p-4">
                <MarkdownFile :path="topicPath(notesPath)" />
              </div>

              <!-- practice: exercise brief + files -->
              <div v-else-if="p.step === 'practice'">
                <div v-if="exerciseReadme" class="max-h-[32rem] overflow-y-auto p-4">
                  <MarkdownFile :path="topicPath(exerciseReadme)" />
                </div>
                <div
                  v-if="exerciseExtras.length > 0"
                  class="flex flex-wrap items-center gap-2 border-t border-(--color-divider) px-4 py-3"
                >
                  <span class="text-xs text-text-3">{{ t('lesson.files') }}</span>
                  <button
                    v-for="ex in exerciseExtras"
                    :key="ex"
                    type="button"
                    class="max-w-56 truncate rounded-lg border border-(--color-divider) bg-(--color-bg) px-2.5 py-1 font-mono text-xs text-text-1 hover:border-brand-2 cursor-pointer"
                    @click="openFile(topicPath(ex), 'exercises')"
                  >
                    {{ ex.split('/').pop() }}
                  </button>
                </div>
              </div>

              <!-- quiz: deck summary -->
              <div v-else-if="p.step === 'quiz'" class="flex flex-wrap items-center gap-3 p-4">
                <div class="min-w-0 flex-1">
                  <p class="text-sm font-medium text-text-1">
                    {{
                      t('lesson.quizReady').replace('{n}', String(deck?.questions.length ?? '…'))
                    }}
                  </p>
                  <p class="mt-0.5 text-xs text-text-3">{{ deckTypes.join(' · ') }}</p>
                </div>
                <button
                  type="button"
                  class="rounded-lg bg-brand-2 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-1 cursor-pointer"
                  @click="startQuiz"
                >
                  {{ t('lesson.startQuiz') }}
                </button>
              </div>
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
