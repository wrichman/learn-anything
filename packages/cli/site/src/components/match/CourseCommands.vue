<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n, type I18nKey } from '@/composables/useI18n';
import {
  getDataVersion,
  loadKnowledgeMap,
  loadTopic,
  loadTopicFiles,
  type Concept,
} from '@/composables/useTopicData';
import MarkdownFile from './MarkdownFile.vue';

/**
 * The three course-level Learn Anything commands with their output:
 * /learn:topic (knowledge map), /learn:status (heatmap, live from state.json)
 * and /learn:review (the latest saved review plan).
 */
const props = defineProps<{ topicSlug: string }>();

const { t } = useI18n();

type Cmd = 'topic' | 'status' | 'review';
const CMDS: { id: Cmd; label: I18nKey; body: I18nKey }[] = [
  { id: 'review', label: 'course.review', body: 'course.reviewBody' },
  { id: 'status', label: 'course.status', body: 'course.statusBody' },
  { id: 'topic', label: 'course.topic', body: 'course.topicBody' },
];
const active = ref<Cmd>('review');
const current = computed(() => CMDS.find((c) => c.id === active.value)!);

const command = computed(() => `/learn:${active.value} ${props.topicSlug}`);
const copied = ref(false);
async function copy() {
  try {
    await navigator.clipboard.writeText(command.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 1500);
  } catch {
    copied.value = false;
  }
}

const state = computed(() => {
  void getDataVersion();
  return loadTopic(props.topicSlug);
});
const knowledgeMap = computed(() => {
  void getDataVersion();
  return loadKnowledgeMap(props.topicSlug);
});
/** Newest review report (file names end in dates). */
const reviewPath = computed(() => {
  void getDataVersion();
  const reports = loadTopicFiles(props.topicSlug)?.reports ?? [];
  const reviews = reports.filter((p) => /(^|\/)review[^/]*\.md$/i.test(p)).sort();
  const last = reviews[reviews.length - 1];
  return last ? `/topics/${props.topicSlug}/${last}` : '';
});

/* --- Status heatmap, same symbols as the status script --- */
const ICON: Record<Concept['status'], string> = {
  mastered: '🟢',
  in_progress: '🔵',
  needs_practice: '🟠',
  unexplored: '⚪',
};
const STATUS_KEY: Record<Concept['status'], I18nKey> = {
  mastered: 'status.mastered',
  in_progress: 'status.inProgress',
  needs_practice: 'status.needsPractice',
  unexplored: 'status.unexplored',
};
const totals = computed(() => {
  const all = state.value?.domains.flatMap((d) => d.concepts) ?? [];
  const count = (s: Concept['status']) => all.filter((c) => c.status === s).length;
  return {
    total: all.length,
    mastered: count('mastered'),
    in_progress: count('in_progress'),
    needs_practice: count('needs_practice'),
    unexplored: count('unexplored'),
  };
});
const pct = computed(() =>
  totals.value.total ? Math.round((totals.value.mastered / totals.value.total) * 100) : 0,
);
</script>

<template>
  <section class="overflow-hidden rounded-2xl border border-(--color-divider) bg-(--color-bg)">
    <!-- Tabs -->
    <div class="flex items-center gap-1 border-b border-(--color-divider) px-3 pt-3" role="tablist">
      <button
        v-for="c in CMDS"
        :key="c.id"
        type="button"
        role="tab"
        :aria-selected="active === c.id"
        class="-mb-px rounded-t-lg border-b-2 px-3 py-2 text-sm font-medium cursor-pointer"
        :class="
          active === c.id
            ? 'border-brand-2 text-text-1'
            : 'border-transparent text-text-3 hover:text-text-1'
        "
        @click="active = c.id"
      >
        {{ t(c.label) }}
      </button>
    </div>

    <div class="p-5">
      <p class="text-xs text-text-2">{{ t(current.body) }}</p>
      <button
        type="button"
        class="mt-3 inline-flex max-w-full items-center gap-2 rounded-lg border border-(--color-divider) bg-(--color-bg-soft) px-3 py-1.5 text-xs text-text-1 hover:border-brand-2 cursor-pointer"
        :title="t('lesson.runHint')"
        @click="copy"
      >
        <code class="truncate">{{ command }}</code>
        <span class="shrink-0 font-medium text-brand-1">
          {{ copied ? t('match.copied') : t('onboarding.copy') }}
        </span>
      </button>

      <div class="mt-3 overflow-hidden rounded-lg border border-(--color-divider)">
        <div
          class="flex items-center gap-2 border-b border-(--color-divider) bg-(--color-bg-soft) px-3 py-1.5 text-[11px] font-medium text-text-3"
        >
          <span class="h-1.5 w-1.5 rounded-full bg-(--match-green-badge)" aria-hidden="true" />
          {{ active === 'status' ? t('course.live') : t('lesson.output') }}
        </div>

        <div class="max-h-[32rem] overflow-y-auto p-4">
          <!-- /learn:review -->
          <template v-if="active === 'review'">
            <MarkdownFile v-if="reviewPath" :path="reviewPath" />
            <p v-else class="text-xs text-text-3">{{ t('lesson.noOutput') }}</p>
          </template>

          <!-- /learn:status -->
          <template v-else-if="active === 'status'">
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-2">
              <span>🟢 {{ totals.mastered }} {{ t('status.mastered') }}</span>
              <span>🔵 {{ totals.in_progress }} {{ t('status.inProgress') }}</span>
              <span>🟠 {{ totals.needs_practice }} {{ t('status.needsPractice') }}</span>
              <span>⚪ {{ totals.unexplored }} {{ t('status.unexplored') }}</span>
              <span class="ml-auto font-medium tabular-nums text-text-1">{{ pct }}%</span>
            </div>
            <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-(--color-divider)">
              <div class="h-full rounded-full bg-mastered" :style="{ width: `${pct}%` }" />
            </div>
            <div class="mt-4 grid gap-4 sm:grid-cols-2">
              <div v-for="d in state?.domains ?? []" :key="d.slug">
                <p class="text-sm font-semibold text-text-1">
                  {{ d.name }}
                  <span class="ml-1 text-xs font-normal text-text-3">
                    {{ d.concepts.filter((c) => c.status === 'mastered').length }}/{{
                      d.concepts.length
                    }}
                  </span>
                </p>
                <ul class="mt-1 space-y-0.5">
                  <li
                    v-for="c in d.concepts"
                    :key="c.slug"
                    class="flex items-center gap-2 text-xs text-text-2"
                    :title="t(STATUS_KEY[c.status])"
                  >
                    <span aria-hidden="true">{{ ICON[c.status] }}</span>
                    <span class="min-w-0 flex-1 truncate">{{ c.name }}</span>
                    <span class="tabular-nums text-text-3">
                      {{ Math.round(c.confidence * 100) }}%
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </template>

          <!-- /learn:topic -->
          <template v-else>
            <MarkdownFile v-if="knowledgeMap" :source="knowledgeMap" />
            <p v-else class="text-xs text-text-3">{{ t('lesson.noOutput') }}</p>
          </template>
        </div>
      </div>
    </div>
  </section>
</template>
