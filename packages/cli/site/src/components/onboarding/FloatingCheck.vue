<script setup lang="ts">
import CheckBadge from './CheckBadge.vue';

/** Floating white card (or small chip) with a red-pen check on the right. */
defineProps<{ value: string; label?: string; chip?: boolean }>();
</script>

<template>
  <div
    v-if="chip"
    class="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full border border-(--color-divider) bg-(--color-bg) pr-1.5 pl-3.5 text-[13px] font-medium text-(--color-text-1) shadow-[0_6px_20px_-8px_rgba(60,60,67,0.25)]"
  >
    {{ value }}
    <CheckBadge :size="22" />
  </div>
  <div
    v-else
    class="flex items-center gap-3 rounded-xl border border-(--color-divider) bg-(--color-bg) p-3 pr-3.5 shadow-[0_12px_32px_-12px_rgba(60,60,67,0.3)]"
  >
    <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-(--color-bg-soft) text-(--color-text-2)">
      <slot name="icon" />
    </span>
    <div class="min-w-0 flex-1">
      <p v-if="label" class="text-xs text-(--color-text-3)">{{ label }}</p>
      <p class="truncate text-sm font-medium text-(--color-text-1)">{{ value }}</p>
    </div>
    <CheckBadge :size="24" />
  </div>
</template>
