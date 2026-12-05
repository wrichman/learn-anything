<script setup lang="ts">
import { useId } from 'vue';

/**
 * Promoted logo, in the Untitled UI manner: a soft tile with a glossy mark,
 * then the wordmark in Inter Bold. The mark is a staircase rising to the
 * right (climbing the ladder), lit from above like glass.
 */
withDefaults(defineProps<{ markOnly?: boolean; tagline?: string }>(), {
  markOnly: false,
  tagline: '',
});

const id = useId();
</script>

<template>
  <span class="inline-flex items-start gap-2.5">
    <span
      class="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-linear-to-b from-white to-[#f5f5f5] shadow-[0_1px_2px_rgb(10_13_18/0.06),inset_0_-2px_0_rgb(10_13_18/0.04)] ring-1 ring-[rgb(10_13_18/0.1)] ring-inset dark:from-[#22262f] dark:to-[#13161b] dark:ring-white/10"
      aria-hidden="true"
    >
      <svg width="20" height="20" viewBox="0 0 20 20">
        <defs>
          <linearGradient :id="`${id}-fill`" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#9e77ed" />
            <stop offset="1" stop-color="#53389e" />
          </linearGradient>
          <clipPath :id="`${id}-clip`">
            <path d="M1 18.5V14h5V9.5h5V5h5V1.5h3V18.5z" />
          </clipPath>
        </defs>
        <!-- Steps -->
        <path
          d="M1 18.5V14h5V9.5h5V5h5V1.5h3V18.5z"
          :fill="`url(#${id}-fill)`"
          stroke="#7f56d9"
          stroke-width="1"
          stroke-linejoin="round"
        />
        <!-- Glass: a lighter upper half, like light falling on the steps -->
        <rect
          x="0"
          y="0"
          width="20"
          height="10"
          fill="#fff"
          fill-opacity="0.22"
          :clip-path="`url(#${id}-clip)`"
        />
      </svg>
    </span>
    <span v-if="!markOnly" class="flex min-w-0 flex-col items-start text-left">
      <span class="text-lg leading-none font-bold tracking-[-0.02em] text-[#0a0d12] dark:text-white"
        >Promoted</span
      >
      <!-- Tagline sits directly under the wordmark -->
      <span
        v-if="tagline"
        class="mt-1 text-xs leading-4 font-semibold text-balance text-[#0a0d12] dark:text-white"
        >{{ tagline }}</span
      >
    </span>
  </span>
</template>
