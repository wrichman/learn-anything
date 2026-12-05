<script setup lang="ts">
import { computed, inject, ref, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from '@/composables/useI18n';
import {
  getDataVersion,
  listAllTopics,
  loadMatch,
  loadTopic,
  type SelectedFilePayload,
} from '@/composables/useTopicData';
import type { ViewMode } from '@/composables/useViewMode';
import SearchTrigger from './SearchTrigger.vue';
import SidebarMobileToggle from './SidebarMobileToggle.vue';
import SidebarTabs from './tabs/SidebarTabs.vue';
import SidebarAccount from './footer/SidebarAccount.vue';
import SidebarCareerTrack from './SidebarCareerTrack.vue';
import NavItem from './nav/NavItem.vue';
import NavGroup from './nav/NavGroup.vue';
import NavBadge from './nav/NavBadge.vue';
import PromotedLogo from '@/components/brand/PromotedLogo.vue';
import { useCareerLevels } from '@/composables/useCareerLevels';
import { OmitQuizSourceType } from '@/composables/topicDataTypes';
import type { IconName } from '@/components/icons/UIcon.vue';

/**
 * App sidebar, Untitled UI "section dividers" pattern:
 * logo · search · primary pages | the open topic's views and outline
 * (or every topic on the dashboard) | career track · account card.
 */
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

const { t } = useI18n();
const route = useRoute();
const mobileOpen = ref(false);
const closeMobile = () => (mobileOpen.value = false);

/* --- Primary pages --- */
const page = computed(() => route.name as string | undefined);

/* --- Topics (dashboard) --- */
const topics = computed(() => {
  void getDataVersion();
  return listAllTopics();
});

/* --- The open topic: its views --- */
const viewMode = inject<Ref<ViewMode>>('viewMode', ref<ViewMode>('map'));
const setViewMode = inject<(m: ViewMode) => void>('setViewMode', () => {});
const topic = computed(() => {
  void getDataVersion();
  return props.topicSlug ? loadTopic(props.topicSlug) : null;
});
const hasMatch = computed(() => {
  void getDataVersion();
  return !!props.topicSlug && !!loadMatch(props.topicSlug);
});
const masteredPct = computed(() => {
  const all = topic.value?.domains.flatMap((d) => d.concepts) ?? [];
  return all.length
    ? Math.round((all.filter((c) => c.status === 'mastered').length / all.length) * 100)
    : 0;
});
const VIEWS: {
  mode: ViewMode;
  icon: IconName;
  label: 'topic.view.map' | 'topic.view.progress' | 'topic.view.match';
}[] = [
  { mode: 'map', icon: 'map', label: 'topic.view.map' },
  { mode: 'progress', icon: 'progress', label: 'topic.view.progress' },
  { mode: 'match', icon: 'target', label: 'topic.view.match' },
];
const fileOpen = computed(() => !!props.selectedFilePath);
function openView(mode: ViewMode) {
  if (fileOpen.value) emit('file-selected', null);
  setViewMode(mode);
  window.scrollTo({ top: 0 });
  closeMobile();
}

/** Course topics that belong to a career track show that track under the outline. */
const { data: career } = useCareerLevels();
const isCareerCourse = computed(
  () => !!props.topicSlug && career.value.companies.some((c) => c.courseTopic === props.topicSlug),
);

function onTopicSelected(slug: string) {
  emit('topic-selected', slug);
  closeMobile();
}
function onFileSelected(file: SelectedFilePayload | null) {
  emit('file-selected', file);
  if (file) closeMobile();
}
function onQuizSelected(quiz: { path: string }) {
  emit('quiz-selected', quiz);
  closeMobile();
}
function onQuizBatchSelected(batch: {
  items: import('@/components/quiz/types').QueueItem[];
  mode: 'sequential' | 'random';
}) {
  emit('quiz-batch-selected', batch);
  closeMobile();
}
</script>

<template>
  <SidebarMobileToggle
    :mobile-open="mobileOpen"
    @toggle="mobileOpen = !mobileOpen"
    @close="closeMobile"
  />

  <aside
    class="fixed top-0 bottom-0 left-0 z-40 flex w-74 flex-col border-r border-(--color-divider) bg-(--color-bg) transition-transform duration-200 lg:translate-x-0 motion-reduce:transition-none"
    :class="mobileOpen ? 'translate-x-0' : '-translate-x-full'"
  >
    <!-- Logo -->
    <div class="px-5 pt-6">
      <button
        type="button"
        class="-m-1 rounded-lg p-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand-3"
        :aria-label="`Promoted, ${t('nav.home')}`"
        @click="emit('back-to-dashboard')"
      >
        <PromotedLogo :tagline="t('brand.slogan')" />
      </button>
    </div>

    <!-- Search -->
    <div class="mt-5 px-5">
      <SearchTrigger @open="emit('search-open')" />
    </div>

    <!-- Navigation -->
    <nav class="mt-5 flex-1 overflow-y-auto px-4 pb-4" :aria-label="t('nav.home')">
      <div class="space-y-0.5">
        <NavItem
          :label="t('nav.home')"
          icon="home"
          :active="page === 'dashboard'"
          @click="
            emit('back-to-dashboard');
            closeMobile();
          "
        />
        <NavItem
          :label="t('nav.level')"
          icon="progress"
          to="/level"
          :active="page === 'level'"
          @click="closeMobile"
        />
        <NavItem
          :label="t('nav.career')"
          icon="career"
          to="/career"
          :active="page === 'career'"
          @click="closeMobile"
        />
        <NavItem
          :label="t('nav.target')"
          icon="target"
          to="/target"
          :active="page === 'target'"
          @click="closeMobile"
        />
        <NavItem
          :label="t('nav.match')"
          icon="match"
          to="/onboarding"
          :active="page === 'onboarding'"
          @click="closeMobile"
        />
      </div>

      <hr class="my-3 border-(--color-divider)" />

      <!-- Open topic: its views, then its outline -->
      <template v-if="context === 'topic' && topicSlug">
        <NavGroup :label="topic?.topic || topicSlug" icon="book">
          <NavItem
            v-for="v in VIEWS"
            :key="v.mode"
            nested
            :label="t(v.label)"
            :active="!fileOpen && viewMode === v.mode"
            @click="openView(v.mode)"
          >
            <template #trailing>
              <NavBadge v-if="v.mode === 'progress'">{{ masteredPct }}%</NavBadge>
              <span
                v-else-if="v.mode === 'match' && hasMatch"
                class="h-2 w-2 rounded-full bg-[#17b26a]"
                aria-hidden="true"
              />
            </template>
          </NavItem>
        </NavGroup>

        <div class="mt-3">
          <SidebarTabs
            :topic-slug="topicSlug"
            :selected-file-path="selectedFilePath"
            :initial-tab="initialTab"
            @file-selected="onFileSelected"
            @quiz-selected="onQuizSelected"
            @quiz-batch-selected="onQuizBatchSelected"
          />
        </div>
      </template>

      <!-- Elsewhere: every topic -->
      <NavGroup v-else :label="t('nav.topics')" icon="book">
        <NavItem
          v-for="tp in topics"
          :key="tp.slug"
          nested
          :label="tp.name"
          :title="tp.name"
          @click="onTopicSelected(tp.slug)"
        >
          <template #trailing>
            <NavBadge>{{ tp.masteredCount }}/{{ tp.totalConcepts }}</NavBadge>
          </template>
        </NavItem>
        <p v-if="topics.length === 0" class="py-2 pl-11 text-sm text-text-3">
          {{ t('dashboard.noTopics') }}
        </p>
      </NavGroup>

      <template v-if="context !== 'topic' || isCareerCourse">
        <hr class="my-3 border-(--color-divider)" />
        <div class="px-1">
          <SidebarCareerTrack
            :locked-topic="context === 'topic' ? topicSlug : undefined"
            :unit="20"
            @navigated="closeMobile"
          />
        </div>
      </template>
    </nav>

    <!-- Account -->
    <div class="px-4 pt-2 pb-5">
      <SidebarAccount />
    </div>
  </aside>
</template>
