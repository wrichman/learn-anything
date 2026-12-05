<script setup lang="ts">
import CompanyLogo from '@/components/career/CompanyLogo.vue';
import CompanySelect from '@/components/career/CompanySelect.vue';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from '@/composables/useI18n';
import { useCareerLevels, type CareerLevel } from '@/composables/useCareerLevels';
import { useCourseNavigation } from '@/composables/useCourseNavigation';
import LevelTrack from '@/components/career/LevelTrack.vue';

const STORAGE_KEY = 'learn-anything-career-track';

const props = defineProps<{
  /** Inside a course: show only the track whose company teaches this topic, without the picker. */
  lockedTopic?: string;
  /** Pixels per span unit for the track. */
  unit?: number;
}>();

const emit = defineEmits<{ navigated: [] }>();

const router = useRouter();
const { t } = useI18n();
const { data } = useCareerLevels();
const { openCourse } = useCourseNavigation();

/** A company the user picked from the select; remembered across visits. */
const chosen = ref<string>(
  (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY)) || '',
);

/** The user's pick if it still exists, else the first company with a course, else the first. */
const companySlug = computed<string>({
  get() {
    const companies = data.value.companies;
    if (companies.some((c) => c.slug === chosen.value)) return chosen.value;
    return (companies.find((c) => c.courseTopic) ?? companies[0])?.slug ?? '';
  },
  set(slug) {
    chosen.value = slug;
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, slug);
  },
});

const company = computed(() =>
  props.lockedTopic
    ? data.value.companies.find((c) => c.courseTopic === props.lockedTopic)
    : data.value.companies.find((c) => c.slug === companySlug.value),
);

function onLevelClick(level: CareerLevel) {
  const c = company.value;
  if (c?.courseTopic && level.courseDomain) {
    void openCourse(c.courseTopic, level.courseDomain);
    emit('navigated');
  }
}

function openPage() {
  void router.push('/career');
  emit('navigated');
}

function openTarget() {
  void router.push('/target');
  emit('navigated');
}

function openOnboarding() {
  const topic = company.value?.courseTopic;
  void router.push({ path: '/onboarding', query: topic ? { topic } : {} });
  emit('navigated');
}
</script>

<template>
  <section v-if="company">
    <div class="mb-2 flex items-center justify-between">
      <p class="text-sm font-semibold text-(--color-nav-fg)">
        {{ t('career.track') }}
      </p>
      <span class="flex gap-3">
        <button
          type="button"
          class="text-xs text-text-3 hover:text-brand-2 transition-colors cursor-pointer"
          @click="openTarget"
        >
          Target &amp; gaps →
        </button>
        <button
          type="button"
          class="text-xs text-text-3 hover:text-brand-2 transition-colors cursor-pointer"
          @click="openPage"
        >
          {{ t('career.title') }} →
        </button>
      </span>
    </div>

    <p v-if="lockedTopic" class="mb-3 flex items-center gap-2 text-sm font-medium text-text-1">
      <CompanyLogo :company="company" size="sm" />
      {{ company.name }}
    </p>
    <CompanySelect
      v-else
      v-model="companySlug"
      class="mb-3"
      size="sm"
      :label="t('career.companies')"
      :options="data.companies.map((c) => ({ value: c.slug, label: c.name, company: c }))"
    />

    <LevelTrack
      :company="company"
      :currency="data.currency"
      :default-location="data.defaultLocation"
      :unit="unit ?? 24"
      compact
      @level-click="onLevelClick"
    />

    <button
      v-if="company.courseTopic"
      type="button"
      class="mt-3 w-full rounded-md border border-(--color-divider) px-3 py-1.5 text-xs font-medium text-text-2 hover:border-brand-2 hover:text-brand-2 transition-colors cursor-pointer"
      @click="openOnboarding"
    >
      {{ t('match.getStarted') }}
    </button>
  </section>
</template>
