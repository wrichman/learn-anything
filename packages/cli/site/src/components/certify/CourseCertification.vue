<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from '@/composables/useI18n';
import { useCertifications } from '@/composables/useCertifications';
import AvatarGroup from './AvatarGroup.vue';
import CertifiedCheck from './CertifiedCheck.vue';

/**
 * A course's certification at a glance: the blue check and the mentors who
 * certified it, then the learners who earned it.
 */
const props = withDefaults(
  defineProps<{
    topic?: string;
    align?: 'center' | 'start';
    size?: 'xs' | 'sm';
    /** One line: mentors | learners. */
    inline?: boolean;
  }>(),
  { topic: undefined, align: 'center', size: 'sm', inline: false },
);

const { t } = useI18n();
const { course } = useCertifications();
const summary = computed(() => course(props.topic));
</script>

<template>
  <div
    v-if="topic"
    class="flex text-xs"
    :class="[
      inline ? 'flex-wrap items-center gap-x-3 gap-y-2' : 'flex-col gap-2',
      !inline && (align === 'center' ? 'items-center text-center' : 'items-start'),
    ]"
  >
    <div v-if="summary.certified" class="flex items-center gap-1.5">
      <CertifiedCheck :size="14" />
      <span class="font-medium text-text-2">{{ t('certify.certifiedBy') }}</span>
      <AvatarGroup
        :people="summary.mentors"
        :max="3"
        :size="size"
        :label="t('certify.certifiedBy')"
      />
    </div>
    <p v-else class="text-text-3">{{ t('certify.notCertified') }}</p>

    <span
      v-if="inline && summary.learners.length > 0"
      class="text-(--color-nav-icon) select-none"
      aria-hidden="true"
      >|</span
    >

    <div v-if="summary.learners.length > 0" class="flex items-center gap-1.5">
      <AvatarGroup
        :people="summary.learners"
        :max="5"
        :size="size"
        :label="t('certify.learners')"
      />
      <span class="text-text-3">
        <span class="font-semibold tabular-nums text-text-2">{{ summary.learners.length }}</span>
        {{ t('certify.learners') }}
      </span>
    </div>
  </div>
</template>
