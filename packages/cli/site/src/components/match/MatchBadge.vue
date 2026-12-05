<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from '@/composables/useI18n';
import type { RatingOrNone } from './matchUtils';

const props = withDefaults(defineProps<{ rating: RatingOrNone; size?: 'sm' | 'md' }>(), {
  size: 'md',
});

const { t } = useI18n();

const LABEL = {
  green: 'match.green',
  yellow: 'match.yellow',
  red: 'match.red',
  none: 'match.unrated',
} as const;

/** check · half-filled circle · cross · dash */
const ICON: Record<RatingOrNone, string> = {
  green: 'M5 12.5l4.5 4.5L19 7.5',
  yellow: 'M12 4a8 8 0 100 16V4z',
  red: 'M7 7l10 10M17 7L7 17',
  none: 'M7 12h10',
};

/** Literal classes so Tailwind keeps each colour variable. */
const FILL: Record<RatingOrNone, string> = {
  green: 'bg-(--match-green-badge) text-white',
  yellow: 'bg-(--match-yellow-badge) text-white',
  red: 'bg-(--match-red-badge) text-white',
  none: 'bg-(--color-divider) text-text-2',
};

const label = computed(() => t(LABEL[props.rating]));
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center gap-1 rounded-full font-semibold whitespace-nowrap shadow-sm"
    :class="[size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs', FILL[rating]]"
  >
    <svg
      :class="size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'"
      viewBox="0 0 24 24"
      aria-hidden="true"
      :fill="rating === 'yellow' ? 'currentColor' : 'none'"
      stroke="currentColor"
      stroke-width="3"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <circle v-if="rating === 'yellow'" cx="12" cy="12" r="8" fill="none" stroke-width="2.5" />
      <path :d="ICON[rating]" :stroke-width="rating === 'yellow' ? 0 : 3" />
    </svg>
    {{ label }}
  </span>
</template>
