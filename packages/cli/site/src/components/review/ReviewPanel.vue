<script setup lang="ts">
import UIcon from '@/components/icons/UIcon.vue';
import { useReviewItems, type ReviewReason, type ReviewItem } from './useReview';
import { useI18n, type I18nKey } from '@/composables/useI18n';
import { useRouter } from 'vue-router';

const router = useRouter();
const { t } = useI18n();
const items = useReviewItems(8);

const REASON_BORDER: Record<ReviewReason, string> = {
  never_practiced: 'var(--color-brand-2)',
  needs_practice: 'var(--color-brand-3)',
  low_confidence: 'var(--color-progress)',
  stale: 'var(--color-text-3)',
};

/** Text shades stay at AA contrast on white and on dark. */
const REASON_TEXT: Record<ReviewReason, string> = {
  never_practiced: 'var(--color-brand-1)',
  needs_practice: 'var(--color-brand-1)',
  low_confidence: 'var(--color-progress)',
  stale: 'var(--color-text-2)',
};

const REASON_KEYS: Record<ReviewReason, I18nKey> = {
  never_practiced: 'review.neverPracticed',
  needs_practice: 'review.needsPractice',
  low_confidence: 'review.lowConfidence',
  stale: 'review.stale',
};

const NEVER_SENTINEL = 365;

function formatTime(item: ReviewItem): string {
  if (item.daysSinceActivity >= NEVER_SENTINEL) return t('review.never');
  return `${item.daysSinceActivity}${t('review.daysAgo')}`;
}

function goToTopic(slug: string): void {
  router.push(`/topics/${slug}`);
}
</script>

<template>
  <div v-if="items.length > 0">
    <!-- Header (matches the page's section headings) -->
    <div class="mb-4 flex items-baseline gap-2">
      <h2 class="!m-0 !border-0 !p-0 text-lg font-semibold text-text-1">{{ t('review.title') }}</h2>
      <span class="text-sm tabular-nums text-text-3">{{ items.length }}</span>
    </div>

    <!-- Items -->
    <div
      class="divide-y divide-(--color-divider) overflow-hidden rounded-xl border border-(--color-divider) bg-(--color-bg) shadow-xs lg:max-h-[400px] lg:overflow-y-auto"
    >
      <button
        v-for="item in items"
        :key="item.topicSlug + '-' + item.conceptSlug"
        class="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-100 hover:bg-(--color-nav-active) cursor-pointer"
        @click="goToTopic(item.topicSlug)"
      >
        <span
          class="h-2 w-2 shrink-0 rounded-full"
          :style="{ background: REASON_BORDER[item.reason] }"
          aria-hidden="true"
        />
        <span class="min-w-0 flex-1">
          <span class="block truncate text-sm font-semibold text-text-1">{{
            item.conceptName
          }}</span>
          <span class="mt-0.5 flex items-center gap-1.5 truncate text-xs text-text-3">
            <span class="font-medium" :style="{ color: REASON_TEXT[item.reason] }">{{
              t(REASON_KEYS[item.reason])
            }}</span>
            <span aria-hidden="true">·</span>
            <span class="tabular-nums">{{ formatTime(item) }}</span>
            <span aria-hidden="true">·</span>
            <span class="truncate">{{ item.topicName }}</span>
          </span>
        </span>
        <UIcon name="chevronRight" :size="16" class="shrink-0 text-(--color-nav-icon)" />
      </button>
    </div>
  </div>
</template>
