<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from '@/composables/useI18n';
import type { TopicSummary } from '@/composables/topicDataTypes';
import type { CareerCompany, TrackColor } from '@/composables/useCareerLevels';
import { useCertifications } from '@/composables/useCertifications';
import CompanyLogo from '@/components/career/CompanyLogo.vue';
import AvatarGroup from '@/components/certify/AvatarGroup.vue';
import CertifiedCheck from '@/components/certify/CertifiedCheck.vue';
import UIcon from '@/components/icons/UIcon.vue';

/**
 * A course as a streaming-style thumbnail: a dark backdrop lit in the
 * company's colour, its logo, the Promoted staircase as a watermark and a
 * progress line along the bottom edge. Details sit under the art.
 */
const props = defineProps<{ topic: TopicSummary; company: CareerCompany | null }>();
defineEmits<{ open: [] }>();

const { t } = useI18n();
const { course } = useCertifications();
const cert = computed(() => course(props.topic.slug));

/** Light colour per track (Untitled UI 500 shades). */
const GLOW: Record<TrackColor, string> = {
  orange: '#f79009',
  green: '#17b26a',
  blue: '#2e90fa',
  purple: '#9e77ed',
  red: '#f04438',
  gray: '#85888e',
};
const ORDER: TrackColor[] = ['purple', 'blue', 'green', 'orange', 'red'];
const glow = computed(() => {
  if (props.company?.color) return GLOW[props.company.color];
  let h = 0;
  for (const ch of props.topic.slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return GLOW[ORDER[h % ORDER.length]!];
});

const art = computed(() => ({
  background: [
    `radial-gradient(120% 90% at 15% 0%, ${glow.value}55 0%, transparent 60%)`,
    `radial-gradient(80% 70% at 100% 100%, ${glow.value}26 0%, transparent 70%)`,
    'linear-gradient(180deg, #13161b 0%, #0c0e12 100%)',
  ].join(','),
}));

/** "ai-sdk" → "AI SDK"-style monogram for topics without a company. */
const monogram = computed(() =>
  props.topic.name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join(''),
);
const kicker = computed(() => (props.company ? t('dashboard.careerTrack') : t('dashboard.topic')));
</script>

<template>
  <button
    type="button"
    class="group flex w-full flex-col text-left cursor-pointer focus-visible:outline-none"
    @click="$emit('open')"
  >
    <!-- Art -->
    <div
      class="relative aspect-[16/10] w-full overflow-hidden rounded-xl ring-1 ring-black/5 transition-[transform,box-shadow] duration-200 ease-out group-hover:-translate-y-1 group-hover:shadow-[0_20px_24px_-4px_rgb(10_13_18/0.12),0_8px_8px_-4px_rgb(10_13_18/0.06)] group-focus-visible:ring-4 group-focus-visible:ring-brand-3/40 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 dark:ring-white/10"
      :style="art"
    >
      <!-- Watermark: the Promoted staircase -->
      <svg
        class="absolute -right-4 -bottom-6 h-[85%] text-white/[0.06] transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1 motion-reduce:transition-none"
        viewBox="0 0 20 20"
        aria-hidden="true"
      >
        <path d="M1 18.5V14h5V9.5h5V5h5V1.5h3V18.5z" fill="currentColor" />
      </svg>

      <!-- Logo or monogram -->
      <div class="absolute top-4 left-4">
        <CompanyLogo v-if="company" :company="company" size="xl" />
        <span
          v-else
          class="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-lg font-bold tracking-tight text-white ring-1 ring-white/15 backdrop-blur-sm"
          aria-hidden="true"
        >
          {{ monogram }}
        </span>
      </div>

      <!-- Certified -->
      <span
        v-if="cert.certified"
        class="absolute top-4 right-4 inline-flex items-center gap-1 rounded-full bg-black/40 py-1 pr-2.5 pl-1.5 text-xs font-medium text-white ring-1 ring-white/10 backdrop-blur-sm"
      >
        <CertifiedCheck :size="14" />
        {{ t('dashboard.certified') }}
      </span>

      <!-- Title over a scrim -->
      <div
        class="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/70 via-black/30 to-transparent px-4 pt-10 pb-4"
      >
        <p class="text-xs font-medium text-white/70">{{ kicker }}</p>
        <p class="mt-0.5 text-base leading-snug font-semibold text-white text-pretty">
          {{ topic.name }}
        </p>
      </div>

      <!-- Progress along the bottom edge -->
      <div
        class="absolute inset-x-0 bottom-0 h-1 bg-white/15"
        role="progressbar"
        :aria-valuenow="topic.percentage"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-label="t('topic.mastered')"
      >
        <div
          class="h-full transition-[width] duration-500"
          :style="{ width: `${Math.max(topic.percentage, 0)}%`, background: glow }"
        />
      </div>
    </div>

    <!-- Details -->
    <div class="mt-3 flex items-center gap-2 text-sm text-text-2">
      <UIcon name="layers" :size="16" class="text-text-3" />
      <span class="tabular-nums">
        {{ topic.domainCount }}
        {{ company ? t('dashboard.promotions') : t('dashboard.domains') }} ·
        {{ topic.totalConcepts }}
        {{ t('dashboard.lessons') }}
      </span>
      <span class="ml-auto font-medium tabular-nums text-text-1">{{ topic.percentage }}%</span>
    </div>
    <div v-if="cert.learners.length > 0" class="mt-2 flex items-center gap-2 text-xs text-text-3">
      <AvatarGroup :people="cert.learners" :max="4" size="xs" :label="t('certify.learners')" />
      <span>
        <span class="font-semibold tabular-nums text-text-2">{{ cert.learners.length }}</span>
        {{ t('certify.learners') }}
      </span>
    </div>
  </button>
</template>
