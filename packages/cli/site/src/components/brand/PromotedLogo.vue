<script setup lang="ts">
/**
 * Promoted wordmark: the name, followed by its mark, a staircase that turns
 * into an arrow at the top step (climbing the ladder, one level at a time).
 * The mark takes the brand colour; the word takes the primary text colour.
 */
withDefaults(defineProps<{ markOnly?: boolean }>(), { markOnly: false });
</script>

<template>
  <span class="inline-flex items-center gap-1.5" :aria-label="markOnly ? 'Promoted' : undefined">
    <span
      v-if="!markOnly"
      class="text-[17px] leading-none font-semibold tracking-[-0.02em] text-text-1"
      >Promoted</span
    >
    <svg
      class="h-[18px] w-[18px] shrink-0 text-brand-1"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <!-- Three steps up, the last one becomes the arrow -->
      <path d="M3 20h5v-5h5v-5h5V4" />
      <path d="M14.5 7.5 18 4l3.5 3.5" />
    </svg>
  </span>
</template>
