<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from '@/composables/useI18n';
import type { SelectedFilePayload } from '@/composables/useTopicData';
import { OmitQuizSourceType } from '@/composables/topicDataTypes';
import type { QueueItem } from '@/components/quiz/types';
import SidebarTopicTree from './SidebarTopicTree.vue';
import SidebarExerciseTree from './SidebarExerciseTree.vue';
import SidebarQuizTree from './SidebarQuizTree.vue';

const props = defineProps<{
  topicSlug?: string;
  selectedFilePath?: string | null;
  initialTab?: OmitQuizSourceType;
}>();

const emit = defineEmits<{
  'file-selected': [file: SelectedFilePayload | null];
  'quiz-selected': [quiz: { path: string }];
  'quiz-batch-selected': [batch: { items: QueueItem[]; mode: 'sequential' | 'random' }];
}>();

const { t } = useI18n();

const tabMode = ref<SelectedFilePayload['sourceTab']>('topics');

watch(
  () => props.initialTab,
  (tab) => {
    if (tab === 'exercises') tabMode.value = tab;
  },
  { immediate: true },
);

const TABS = [
  { id: 'topics', label: 'sidebar.topics' },
  { id: 'exercises', label: 'sidebar.exercises' },
  { id: 'quizzes', label: 'sidebar.quizzes' },
] as const;

function switchTab(tab: 'topics' | 'exercises' | 'quizzes') {
  tabMode.value = tab;
}

function onFileSelected(payload: { path: string; type: 'markdown' | 'code' }) {
  emit('file-selected', {
    ...payload,
    sourceTab: tabMode.value as SelectedFilePayload['sourceTab'],
  });
}

function onKnowledgeMap() {
  emit('file-selected', null);
}

function onQuizSelected(quiz: { path: string }) {
  emit('quiz-selected', quiz);
}

function onQuizBatchSelected(batch: { items: QueueItem[]; mode: 'sequential' | 'random' }) {
  emit('quiz-batch-selected', batch);
}
</script>

<template>
  <div
    class="grid grid-cols-3 gap-0.5 rounded-lg bg-(--color-bg-soft) p-0.5 ring-1 ring-(--color-divider) ring-inset"
    role="tablist"
  >
    <button
      v-for="tab in TABS"
      :key="tab.id"
      type="button"
      role="tab"
      :aria-selected="tabMode === tab.id"
      class="h-8 rounded-md text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-brand-3"
      :class="
        tabMode === tab.id
          ? 'bg-(--color-bg) text-(--color-nav-fg-active) shadow-xs ring-1 ring-(--color-divider)'
          : 'text-text-3 hover:text-(--color-nav-fg)'
      "
      @click="switchTab(tab.id)"
    >
      {{ t(tab.label) }}
    </button>
  </div>

  <SidebarTopicTree
    v-if="tabMode === 'topics' && topicSlug"
    :topic-slug="topicSlug"
    :selected-file-path="selectedFilePath"
    @file-selected="onFileSelected"
    @knowledge-map="onKnowledgeMap"
  />

  <SidebarExerciseTree
    v-if="tabMode === 'exercises' && topicSlug"
    :topic-slug="topicSlug"
    :selected-file-path="selectedFilePath"
    @file-selected="onFileSelected"
  />

  <SidebarQuizTree
    v-if="tabMode === 'quizzes' && topicSlug"
    :topic-slug="topicSlug"
    @quiz-selected="onQuizSelected"
    @quiz-batch-selected="onQuizBatchSelected"
  />
</template>
