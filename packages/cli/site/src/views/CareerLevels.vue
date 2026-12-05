<script setup lang="ts">
import CompanyLogo from '@/components/career/CompanyLogo.vue';
import { computed, ref, watch } from 'vue';
import { useI18n } from '@/composables/useI18n';
import {
  useCareerLevels,
  type CareerCompany,
  type CareerLevel,
} from '@/composables/useCareerLevels';
import { useCourseNavigation } from '@/composables/useCourseNavigation';
import LevelTrack from '@/components/career/LevelTrack.vue';
import CourseCertification from '@/components/certify/CourseCertification.vue';

const { t } = useI18n();
const { data, source } = useCareerLevels();
const { openCourse } = useCourseNavigation();

/** Companies shown as columns; the first three by default. */
const selected = ref<string[]>([]);
watch(
  () => data.value.companies,
  (companies) => {
    const known = new Set(companies.map((c) => c.slug));
    const kept = selected.value.filter((s) => known.has(s));
    selected.value = kept.length > 0 ? kept : companies.slice(0, 3).map((c) => c.slug);
  },
  { immediate: true },
);

const columns = computed(() => data.value.companies.filter((c) => selected.value.includes(c.slug)));

function toggle(slug: string) {
  selected.value = selected.value.includes(slug)
    ? selected.value.filter((s) => s !== slug)
    : [...selected.value, slug];
}

function onLevelClick(company: CareerCompany, level: CareerLevel) {
  if (company.courseTopic && level.courseDomain) {
    openCourse(company.courseTopic, level.courseDomain);
  }
}
</script>

<template>
  <div class="w-full pr-0 lg:pr-8 xl:pr-12 2xl:pr-16">
    <div class="flex items-center gap-3 mb-4">
      <span class="w-1 h-6 rounded-full bg-brand-2 shrink-0" />
      <h1>{{ t('career.title') }}</h1>
    </div>
    <p class="text-sm text-text-3 mb-6">{{ t('career.subtitle') }}</p>

    <!-- Company chips -->
    <div class="flex flex-wrap gap-2 mb-8" role="group" :aria-label="t('career.companies')">
      <button
        v-for="c in data.companies"
        :key="c.slug"
        type="button"
        class="inline-flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-4 text-sm transition-colors cursor-pointer"
        :class="
          selected.includes(c.slug)
            ? 'border-brand-2 bg-(--color-brand-soft) text-text-1 font-medium'
            : 'border-(--color-divider) text-text-2 hover:text-text-1 hover:border-(--color-border)'
        "
        :aria-pressed="selected.includes(c.slug)"
        @click="toggle(c.slug)"
      >
        <CompanyLogo :company="c" size="sm" />
        {{ c.name }}
      </button>
    </div>

    <p v-if="columns.length === 0" class="py-16 text-center text-sm text-text-2">
      {{ t('career.noneSelected') }}
    </p>

    <!-- Ladders -->
    <div
      v-else
      class="grid gap-1.5 items-start"
      :style="{ gridTemplateColumns: `repeat(${columns.length}, minmax(180px, 1fr))` }"
    >
      <section v-for="c in columns" :key="c.slug" class="min-w-0">
        <header class="mb-2 flex items-center justify-center gap-2">
          <CompanyLogo :company="c" size="md" />
          <h2 class="!m-0 !border-0 !p-0 text-base font-semibold text-text-1">{{ c.name }}</h2>
          <button
            type="button"
            class="text-text-3 hover:text-text-1 cursor-pointer"
            :aria-label="`Remove ${c.name}`"
            @click="toggle(c.slug)"
          >
            ✕
          </button>
        </header>
        <CourseCertification :topic="c.courseTopic" class="mb-4 min-h-[4.5rem]" />
        <LevelTrack
          :company="c"
          :currency="data.currency"
          :default-location="data.defaultLocation"
          @level-click="(level) => onLevelClick(c, level)"
        />
      </section>
    </div>

    <p class="mt-8 text-xs text-text-3">
      {{ source === 'project' ? t('career.sourceProject') : t('career.sourceDefault') }}
    </p>
  </div>
</template>
