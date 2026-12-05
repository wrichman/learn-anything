<script setup lang="ts">
import { useI18n } from '@/composables/useI18n';
import { usePlatform } from '@/composables/usePlatform';
import UIcon from '@/components/icons/UIcon.vue';

const { t } = useI18n();

const { isMac } = usePlatform();

defineEmits<{ open: [] }>();
</script>

<template>
  <button
    class="flex h-10 w-full items-center gap-2 rounded-lg border border-(--color-border) bg-(--color-bg) px-3 text-[15px] text-text-3 shadow-xs transition-colors hover:border-(--color-nav-icon) cursor-pointer focus-visible:outline-none focus-visible:border-brand-3 focus-visible:ring-4 focus-visible:ring-(--color-brand-soft)"
    :aria-label="t('search.open')"
    @click="$emit('open')"
  >
    <UIcon name="search" :size="20" class="text-(--color-nav-icon-hover)" />
    <span class="flex-1 text-left">{{ t('search.placeholder') }}</span>
    <kbd
      class="shrink-0 rounded-[4px] px-1 py-px font-sans text-xs font-medium text-text-3 ring-1 ring-inset ring-(--color-divider)"
    >
      {{ isMac ? t('search.shortcutMac') : t('search.shortcutNonMac') }}
    </kbd>
  </button>
</template>
