<script setup lang="ts">
import { computed, ref } from 'vue';
import type { SelectedFilePayload } from '@/composables/useTopicData';
import SearchTrigger from './SearchTrigger.vue';
import SidebarMobileToggle from './SidebarMobileToggle.vue';
import SidebarDashboard from './SidebarDashboard.vue';
import SidebarTabs from './tabs/SidebarTabs.vue';
import SidebarFooter from './footer/SidebarFooter.vue';
import SidebarCareerTrack from './SidebarCareerTrack.vue';
import PromotedLogo from '@/components/brand/PromotedLogo.vue';
import { useCareerLevels } from '@/composables/useCareerLevels';
import { OmitQuizSourceType } from '@/composables/topicDataTypes';

const props = defineProps<{
  context: 'dashboard' | 'topic';
  topicSlug?: string;
  initialTab?: OmitQuizSourceType;
  selectedFilePath?: string | null;
}>();

const emit = defineEmits<{
  'file-selected': [file: SelectedFilePayload | null];
  'topic-selected': [slug: string];
  'back-to-dashboard': [];
  'search-open': [];
  'quiz-selected': [quiz: { path: string }];
  'quiz-batch-selected': [
    batch: {
      items: import('@/components/quiz/types').QueueItem[];
      mode: 'sequential' | 'random';
    },
  ];
}>();

const mobileOpen = ref(false);

/** Course topics that belong to a career track show that track under the course tree. */
const { data: career } = useCareerLevels();
const isCareerCourse = computed(
  () => !!props.topicSlug && career.value.companies.some((c) => c.courseTopic === props.topicSlug),
);

function onMobileClose() {
  mobileOpen.value = false;
}

function onTopicSelected(slug: string) {
  emit('topic-selected', slug);
  mobileOpen.value = false;
}

function onFileSelected(file: SelectedFilePayload | null) {
  emit('file-selected', file);
  if (file) mobileOpen.value = false;
}

function onQuizSelected(quiz: { path: string }) {
  emit('quiz-selected', quiz);
  mobileOpen.value = false;
}

function onQuizBatchSelected(batch: {
  items: import('@/components/quiz/types').QueueItem[];
  mode: 'sequential' | 'random';
}) {
  emit('quiz-batch-selected', batch);
  mobileOpen.value = false;
}
</script>

<template>
  <SidebarMobileToggle
    :mobile-open="mobileOpen"
    @toggle="mobileOpen = !mobileOpen"
    @close="onMobileClose"
  />

  <aside
    class="fixed top-0 left-0 bottom-0 z-40 w-68 bg-(--color-bg-alt) flex flex-col transition-transform duration-200 lg:translate-x-0"
    :class="mobileOpen ? 'translate-x-0' : '-translate-x-full'"
  >
    <div class="px-6 pt-6 pb-4">
      <button
        class="-mx-1 rounded-md px-1 py-0.5 cursor-pointer transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-brand-2"
        aria-label="Promoted, home"
        @click="emit('back-to-dashboard')"
      >
        <PromotedLogo />
      </button>
    </div>

    <div class="px-6 pb-3">
      <SearchTrigger @open="emit('search-open')" />
    </div>

    <div class="mx-6 border-t border-(--color-divider)" />

    <!-- Dashboard: topic list -->
    <SidebarDashboard
      v-if="context === 'dashboard'"
      @topic-selected="onTopicSelected"
      @navigated="onMobileClose"
    />

    <!-- Topic mode: tabs + trees -->
    <SidebarTabs
      v-else
      :topic-slug="topicSlug"
      :selected-file-path="selectedFilePath"
      :initial-tab="initialTab"
      @file-selected="onFileSelected"
      @quiz-selected="onQuizSelected"
      @quiz-batch-selected="onQuizBatchSelected"
    />

    <div
      v-if="context === 'topic' && isCareerCourse"
      class="max-h-[48%] shrink-0 overflow-y-auto border-t border-(--color-divider) px-6 py-4"
    >
      <SidebarCareerTrack :locked-topic="topicSlug" :unit="20" @navigated="onMobileClose" />
    </div>

    <SidebarFooter />
  </aside>
</template>
