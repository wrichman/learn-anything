<script setup lang="ts">
/** Untitled UI "pill" count badge for sidebar rows. */
withDefaults(defineProps<{ tone?: 'gray' | 'brand' }>(), { tone: 'gray' });
</script>

<template>
  <span
    class="inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ring-1 ring-inset"
    :class="
      tone === 'brand'
        ? 'bg-(--color-brand-soft) text-brand-1 ring-brand-3/30'
        : 'bg-(--color-bg-soft) text-(--color-nav-fg) ring-(--color-divider)'
    "
  >
    <slot />
  </span>
</template>
