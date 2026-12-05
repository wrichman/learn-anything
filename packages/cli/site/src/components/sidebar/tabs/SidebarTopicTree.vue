<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue';
import { useI18n } from '@/composables/useI18n';
import {
  loadMatch,
  loadTopic,
  loadTopicFiles,
  getDataVersion,
  type Concept,
  type Domain,
} from '@/composables/useTopicData';
import type { ViewMode } from '@/composables/useViewMode';
import { useLessonFocus } from '@/composables/useLessonFocus';
import { lessonFiles } from '@/components/match/lessonFiles';
import { headingSlug } from '@/utils/slug';
import { useCertifications } from '@/composables/useCertifications';
import CertifiedCheck from '@/components/certify/CertifiedCheck.vue';

/**
 * Course outline with scroll-spy: every domain and concept by name.
 * - A domain scrolls the page to its section (Map or Skill match view).
 * - A concept opens its lesson on the Skill match page when the topic has a
 *   skill match, otherwise its latest lesson notes, otherwise its section.
 * - While the page scrolls, the section (and lesson) in view is highlighted.
 */
const props = defineProps<{
  topicSlug: string;
  selectedFilePath?: string | null;
}>();

const emit = defineEmits<{
  'file-selected': [file: { path: string; type: 'markdown' }];
  'knowledge-map': [];
}>();

const { t } = useI18n();
const { lesson: lessonCert } = useCertifications();
const viewMode = inject<Ref<ViewMode>>('viewMode', ref<ViewMode>('map'));
const setViewMode = inject<(m: ViewMode) => void>('setViewMode', () => {});
const { request: focusLesson } = useLessonFocus();

const state = computed(() => {
  void getDataVersion();
  return loadTopic(props.topicSlug);
});
const match = computed(() => {
  void getDataVersion();
  return loadMatch(props.topicSlug);
});
const files = computed(() => {
  void getDataVersion();
  return loadTopicFiles(props.topicSlug);
});

/** "59 → 60: Reliable Contributor" → { tag: "59 → 60", title: "Reliable Contributor" } */
function splitName(name: string) {
  const i = name.indexOf(':');
  return i > 0 && i < 16
    ? { tag: name.slice(0, i).trim(), title: name.slice(i + 1).trim() }
    : { tag: '', title: name };
}

/* --- Expansion: the active domain opens automatically; clicks toggle --- */
const expanded = ref<Set<string>>(new Set());
function toggle(slug: string) {
  const next = new Set(expanded.value);
  if (next.has(slug)) next.delete(slug);
  else next.add(slug);
  expanded.value = next;
}
watch(
  () => props.topicSlug,
  () => {
    const first = state.value?.domains[0]?.slug;
    expanded.value = new Set(first ? [first] : []);
  },
  { immediate: true },
);

/* --- Page targets --- */
function domainTargetId(d: Domain): string {
  return viewMode.value === 'match' ? `chapter-${d.slug}` : headingSlug(d.name);
}

const fileOpen = computed(() => !!props.selectedFilePath);

async function backToOverview() {
  if (fileOpen.value) {
    emit('knowledge-map');
    await nextTick();
    await nextTick();
  }
}

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return false;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  history.replaceState(history.state, '', `#${id}`);
  return true;
}

async function goDomain(d: Domain) {
  if (!expanded.value.has(d.slug)) toggle(d.slug);
  if (viewMode.value === 'progress') setViewMode('map');
  await backToOverview();
  activeDomain.value = d.slug;
  holdSpy();
  scrollToId(domainTargetId(d));
}

async function goLesson(d: Domain, c: Concept) {
  activeDomain.value = d.slug;
  activeLesson.value = c.slug;
  holdSpy();
  if (match.value) {
    if (viewMode.value !== 'match') setViewMode('match');
    await backToOverview();
    focusLesson(props.topicSlug, c.slug);
    return;
  }
  const notes = lessonFiles(files.value, c).sessions[0];
  if (notes) {
    emit('file-selected', { path: `/topics/${props.topicSlug}/${notes}`, type: 'markdown' });
    return;
  }
  await goDomain(d);
}

/* --- Scroll-spy --- */
const activeDomain = ref('');
const activeLesson = ref('');
/**
 * Pause the spy while a click-triggered smooth scroll is in flight: resume
 * once scrolling has been idle for 200 ms (or after 3 s at most).
 */
let holding = false;
let holdTimer: ReturnType<typeof setTimeout> | undefined;
let holdCap: ReturnType<typeof setTimeout> | undefined;
function release() {
  holding = false;
  clearTimeout(holdTimer);
  clearTimeout(holdCap);
}
function holdSpy() {
  holding = true;
  clearTimeout(holdTimer);
  clearTimeout(holdCap);
  holdTimer = setTimeout(release, 400);
  holdCap = setTimeout(release, 3000);
}

const OFFSET = 120;
function spy() {
  if (holding) {
    clearTimeout(holdTimer);
    holdTimer = setTimeout(release, 200);
    return;
  }
  if (fileOpen.value || !state.value) return;
  let dom = '';
  for (const d of state.value.domains) {
    const el = document.getElementById(domainTargetId(d));
    if (el && el.getBoundingClientRect().top <= OFFSET) dom = d.slug;
  }
  if (!dom) dom = state.value.domains[0]?.slug ?? '';
  activeDomain.value = dom;

  let lesson = '';
  if (viewMode.value === 'match') {
    const d = state.value.domains.find((x) => x.slug === dom);
    for (const c of d?.concepts ?? []) {
      const el = document.getElementById(`lesson-${c.slug}`);
      if (el && el.getBoundingClientRect().top <= OFFSET + 40) lesson = c.slug;
    }
  }
  activeLesson.value = lesson;
}

let frame = 0;
function onScroll() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    spy();
  });
}
onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true });
  setTimeout(spy, 300);
});
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll);
  if (frame) cancelAnimationFrame(frame);
  release();
});
watch([viewMode, fileOpen, () => getDataVersion()], () => setTimeout(spy, 300));

/** Keep the active domain open as the page scrolls. */
watch(activeDomain, (slug) => {
  if (slug && !expanded.value.has(slug)) expanded.value = new Set([...expanded.value, slug]);
});

const DOT: Record<Concept['status'], string> = {
  mastered: 'bg-(--color-mastered)',
  in_progress: 'bg-[#3b7be8]',
  needs_practice: 'bg-(--color-progress)',
  unexplored: 'bg-transparent ring-1 ring-inset ring-(--color-border)',
};
</script>

<template>
  <nav class="flex-1 overflow-y-auto px-6 py-3" :aria-label="t('sidebar.topics')">
    <button
      class="w-full text-left text-sm font-semibold text-brand-2 hover:text-brand-1 transition-colors cursor-pointer mb-3"
      @click="$emit('knowledge-map')"
    >
      {{ state?.topic || topicSlug }}
    </button>

    <ul v-if="state && state.domains.length > 0" class="space-y-0.5">
      <li v-for="d in state.domains" :key="d.slug">
        <div
          class="group flex items-center rounded-md transition-colors"
          :class="activeDomain === d.slug ? 'bg-(--color-bg-soft)' : ''"
        >
          <button
            type="button"
            class="flex h-7 w-6 shrink-0 items-center justify-center text-text-3 hover:text-text-1 cursor-pointer"
            :aria-expanded="expanded.has(d.slug)"
            :aria-label="d.name"
            @click="toggle(d.slug)"
          >
            <svg
              class="h-3 w-3 transition-transform duration-150"
              :class="expanded.has(d.slug) ? 'rotate-90' : ''"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="3"
              aria-hidden="true"
            >
              <path d="M9 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            class="flex min-w-0 flex-1 items-baseline gap-1.5 py-1 pr-2 text-left text-sm cursor-pointer"
            :class="
              activeDomain === d.slug
                ? 'font-semibold text-text-1'
                : 'font-medium text-text-2 hover:text-text-1'
            "
            :aria-current="activeDomain === d.slug ? 'location' : undefined"
            @click="goDomain(d)"
          >
            <span
              v-if="splitName(d.name).tag"
              class="shrink-0 text-[11px] tabular-nums text-text-3"
              >{{ splitName(d.name).tag }}</span
            >
            <span class="truncate">{{ splitName(d.name).title }}</span>
          </button>
        </div>

        <ul
          v-if="expanded.has(d.slug)"
          class="mb-1.5 ml-3 mt-0.5 space-y-px border-l border-(--color-divider) pl-2"
        >
          <li v-for="c in d.concepts" :key="c.slug">
            <button
              type="button"
              class="relative flex w-full items-center gap-2 rounded-md py-1 pl-2 pr-1 text-left text-xs transition-colors cursor-pointer"
              :class="
                activeLesson === c.slug
                  ? 'bg-(--color-brand-soft) font-medium text-brand-1'
                  : 'text-text-2 hover:bg-(--color-bg-soft) hover:text-text-1'
              "
              :aria-current="activeLesson === c.slug ? 'location' : undefined"
              :title="c.name"
              @click="goLesson(d, c)"
            >
              <span class="h-1.5 w-1.5 shrink-0 rounded-full" :class="DOT[c.status]" />
              <span class="truncate">{{ c.name }}</span>
              <CertifiedCheck
                v-if="lessonCert(topicSlug, c.slug).certified"
                :size="12"
                :label="t('certify.lessonCertified')"
              />
            </button>
          </li>
        </ul>
      </li>
    </ul>
    <div v-else class="py-2 text-xs text-text-3">{{ t('sidebar.noNotes') }}</div>
  </nav>
</template>
