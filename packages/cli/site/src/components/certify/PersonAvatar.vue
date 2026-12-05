<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { CertPerson } from '@/composables/useCertifications';
import CertifiedCheck from './CertifiedCheck.vue';

/** One round avatar: the person's image, else their initials. Mentors can show a blue check. */
const props = withDefaults(
  defineProps<{
    person: CertPerson;
    size?: 'xs' | 'sm' | 'md';
    /** Show the blue check at the bottom-right (for certified mentors). */
    verified?: boolean;
    /** Ring in the page colour, so overlapping avatars stay separate. */
    ring?: boolean;
  }>(),
  { size: 'sm', verified: false, ring: true },
);

const SIZE = { xs: 'h-6 w-6 text-[10px]', sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm' } as const;
const CHECK = { xs: 10, sm: 12, md: 14 } as const;

const failed = ref(false);
watch(
  () => props.person.avatar,
  () => (failed.value = false),
);

const initials = computed(() =>
  props.person.name
    .split(/\s+/)
    .map((w) => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase(),
);

const title = computed(() =>
  props.person.headline ? `${props.person.name} · ${props.person.headline}` : props.person.name,
);
</script>

<template>
  <span class="relative inline-flex shrink-0" :title="title">
    <span
      class="inline-flex items-center justify-center overflow-hidden rounded-full bg-(--color-bg-soft) font-semibold text-text-2"
      :class="[SIZE[size], ring ? 'ring-[1.5px] ring-(--color-bg)' : 'ring-1 ring-black/10 dark:ring-white/10']"
    >
      <img
        v-if="person.avatar && !failed"
        :src="person.avatar"
        :alt="person.name"
        class="h-full w-full object-cover"
        loading="lazy"
        referrerpolicy="no-referrer"
        @error="failed = true"
      />
      <span v-else aria-hidden="true">{{ initials }}</span>
    </span>
    <span
      v-if="verified"
      class="absolute -bottom-0.5 -right-0.5 rounded-full bg-(--color-bg) leading-none"
    >
      <CertifiedCheck :size="CHECK[size]" />
    </span>
  </span>
</template>
