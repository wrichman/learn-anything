<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from '@/composables/useI18n';
import type { GapProgress } from './gapProgress';

const props = defineProps<{ progress: GapProgress; target?: string }>();

const { t } = useI18n();

const pct = (n: number) => `${(n / Math.max(props.progress.gaps, 1)) * 100}%`;

const title = computed(() =>
  props.target
    ? t('progress.title').replace('{target}', props.target)
    : t('progress.titleNoTarget'),
);
const done = computed(
  () => props.progress.gaps > 0 && props.progress.closed === props.progress.gaps,
);
</script>

<template>
  <div
    role="progressbar"
    :aria-label="title"
    :aria-valuenow="progress.closed"
    aria-valuemin="0"
    :aria-valuemax="progress.gaps"
  >
    <div class="flex flex-wrap items-baseline justify-between gap-2 text-xs">
      <span class="font-semibold text-text-1">{{ title }}</span>
      <span class="tabular-nums text-text-2">
        {{
          t('progress.count')
            .replace('{closed}', String(progress.closed))
            .replace('{gaps}', String(progress.gaps))
        }}
        <template v-if="progress.closing > 0">
          · {{ t('progress.closing').replace('{n}', String(progress.closing)) }}
        </template>
      </span>
    </div>
    <div class="mt-1.5 flex h-2 overflow-hidden rounded-full bg-(--color-divider)">
      <span
        class="transition-[width] duration-700 ease-out"
        :style="{ width: pct(progress.closed), background: 'var(--match-green)' }"
      />
      <span
        class="transition-[width] duration-700 ease-out"
        :style="{ width: pct(progress.closing), background: 'var(--match-yellow)' }"
      />
    </div>
    <p v-if="done" class="mt-1.5 text-xs font-medium text-(--match-green)">
      {{ target ? t('progress.done').replace('{target}', target) : t('progress.doneNoTarget') }}
    </p>
  </div>
</template>
