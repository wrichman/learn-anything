<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from '@/composables/useI18n';
import { PROFILE_ACCEPT, useProfile, type ProfileKind } from '@/composables/useProfile';

const props = defineProps<{ kind: ProfileKind; label: string; hint: string }>();

const { t } = useI18n();
const { files, busy, uploadFile, remove } = useProfile();

const current = computed(() => files.value.find((f) => f.kind === props.kind) ?? null);
const input = ref<HTMLInputElement | null>(null);
const dragging = ref(false);

function pick(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (file) void uploadFile(props.kind, file);
  if (input.value) input.value.value = '';
}

function drop(e: DragEvent) {
  dragging.value = false;
  const file = e.dataTransfer?.files?.[0];
  if (file) void uploadFile(props.kind, file);
}

function size(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1048576).toFixed(1)} MB`;
}
</script>

<template>
  <div>
    <div
      v-if="current"
      class="flex items-center justify-between gap-3 rounded-lg border border-(--color-divider) bg-(--color-bg) px-4 py-3"
    >
      <div class="min-w-0">
        <p class="truncate text-sm font-medium text-text-1">
          <span class="text-(--match-green)" aria-hidden="true">✓</span> {{ current.name }}
        </p>
        <p class="text-xs text-text-3">
          {{ size(current.size) }} · {{ new Date(current.updated).toLocaleString() }}
        </p>
      </div>
      <div class="flex shrink-0 gap-2">
        <button
          type="button"
          class="rounded-md px-2.5 py-1 text-xs text-text-2 hover:bg-(--color-bg-soft) hover:text-text-1 cursor-pointer"
          :disabled="busy === kind"
          @click="input?.click()"
        >
          {{ t('onboarding.replace') }}
        </button>
        <button
          type="button"
          class="rounded-md px-2.5 py-1 text-xs text-text-2 hover:bg-(--color-bg-soft) hover:text-(--match-red) cursor-pointer"
          :disabled="busy === kind"
          @click="remove(kind)"
        >
          {{ t('onboarding.remove') }}
        </button>
      </div>
    </div>

    <button
      v-else
      type="button"
      class="flex w-full flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors cursor-pointer"
      :class="
        dragging
          ? 'border-brand-2 bg-(--color-brand-soft)'
          : 'border-(--color-divider) hover:border-(--color-border)'
      "
      :disabled="busy === kind"
      @click="input?.click()"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="drop"
    >
      <span class="text-sm font-medium text-text-1">
        {{ busy === kind ? t('onboarding.uploading') : label }}
      </span>
      <span class="mt-1 text-xs text-text-3">{{ hint }}</span>
    </button>

    <input ref="input" type="file" class="hidden" :accept="PROFILE_ACCEPT" @change="pick" />
  </div>
</template>
