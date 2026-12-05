<script setup lang="ts">
import { computed, ref, watch } from 'vue';

/**
 * A company's logo: its `logo` URL, else the favicon of its `domain`
 * (default `<slug>.com`). Falls back to a coloured initial when neither
 * loads, or when the company is unknown (`name` only).
 */
const props = withDefaults(
  defineProps<{
    company?: { slug: string; name: string; domain?: string; logo?: string } | null;
    /** Used when there is no company (e.g. a topic that isn't a career track). */
    name?: string;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  }>(),
  { size: 'sm', company: null, name: '' },
);

const SIZE = {
  xs: 'h-4 w-4 rounded text-[9px]',
  sm: 'h-5 w-5 rounded-md text-[10px]',
  md: 'h-7 w-7 rounded-lg text-xs',
  lg: 'h-10 w-10 rounded-full text-base',
  xl: 'h-12 w-12 rounded-xl text-lg shadow-lg',
} as const;

const label = computed(() => props.company?.name ?? props.name);

const src = computed(() => {
  const c = props.company;
  if (!c) return '';
  if (c.logo) return c.logo;
  const domain = c.domain ?? `${c.slug}.com`;
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
});

const failed = ref(false);
watch(src, () => (failed.value = false));

/** Stable hue per name, for the fallback initial. */
const hue = computed(() => {
  let h = 0;
  for (const ch of label.value) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
});
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center justify-center overflow-hidden bg-white ring-1 ring-black/5 dark:ring-white/10"
    :class="SIZE[size]"
    :title="label"
  >
    <img
      v-if="src && !failed"
      :src="src"
      :alt="`${label} logo`"
      class="h-[78%] w-[78%] object-contain"
      loading="lazy"
      referrerpolicy="no-referrer"
      @error="failed = true"
    />
    <span
      v-else
      class="flex h-full w-full items-center justify-center font-semibold text-white"
      :style="{ background: `hsl(${hue} 45% 42%)` }"
      aria-hidden="true"
      >{{ label.charAt(0).toUpperCase() }}</span
    >
  </span>
</template>
