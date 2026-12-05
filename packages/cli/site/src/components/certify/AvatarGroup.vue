<script setup lang="ts">
import { computed } from 'vue';
import type { CertPerson } from '@/composables/useCertifications';
import PersonAvatar from './PersonAvatar.vue';

/** Slightly overlapping avatars with a "+N" chip for the rest. */
const props = withDefaults(
  defineProps<{
    people: CertPerson[];
    /** Most avatars to show before the "+N" chip. */
    max?: number;
    size?: 'xs' | 'sm' | 'md';
    /** Accessible name for the group, e.g. "Certified by". */
    label?: string;
  }>(),
  { max: 5, size: 'sm', label: '' },
);

const shown = computed(() => props.people.slice(0, props.max));
const rest = computed(() => Math.max(0, props.people.length - props.max));
const restNames = computed(() =>
  props.people
    .slice(props.max)
    .map((p) => p.name)
    .join(', '),
);

const SPACE = { xs: '-space-x-1.5', sm: '-space-x-2', md: '-space-x-2.5' } as const;
const CHIP = { xs: 'h-6 min-w-6 text-[10px]', sm: 'h-8 min-w-8 text-xs', md: 'h-10 min-w-10 text-sm' } as const;
</script>

<template>
  <span
    v-if="people.length > 0"
    class="inline-flex items-center"
    :class="SPACE[size]"
    role="group"
    :aria-label="label || undefined"
  >
    <PersonAvatar v-for="p in shown" :key="p.id" :person="p" :size="size" />
    <span
      v-if="rest > 0"
      class="inline-flex items-center justify-center rounded-full bg-(--color-bg-soft) px-1 font-semibold text-text-3 ring-[1.5px] ring-(--color-bg)"
      :class="CHIP[size]"
      :title="restNames"
    >
      +{{ rest }}
    </span>
  </span>
</template>
