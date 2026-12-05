<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from '@/composables/useI18n';
import { PROFILE_ACCEPT, useProfile, type ProfileKind } from '@/composables/useProfile';

const props = defineProps<{
  kind: ProfileKind;
  label: string;
  hint: string;
  /** Show the uploaded file above its chip (PDF inline, text as text). */
  preview?: boolean;
}>();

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

const previewUrl = computed(() =>
  current.value
    ? `/api/profile/file?kind=${props.kind}&v=${encodeURIComponent(current.value.updated)}`
    : '',
);
const isPdf = computed(() => current.value?.name.toLowerCase().endsWith('.pdf') ?? false);
const isText = computed(() => /\.(txt|md)$/i.test(current.value?.name ?? ''));
const previewText = ref('');
watch(
  [previewUrl, isText, () => props.preview],
  async ([url, text, wanted]) => {
    previewText.value = '';
    if (!wanted || !text || !url) return;
    try {
      const res = await fetch(url);
      if (res.ok) previewText.value = (await res.text()).slice(0, 4000);
    } catch {
      previewText.value = '';
    }
  },
  { immediate: true },
);

const ext = computed(() => current.value?.name.split('.').pop()?.toUpperCase() ?? '');
const updated = computed(() =>
  current.value
    ? new Date(current.value.updated).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '',
);
</script>

<template>
  <div class="flex h-full flex-col gap-3">
    <!-- Preview -->
    <div
      v-if="current && preview && (isPdf || previewText)"
      class="min-h-64 flex-1 overflow-hidden rounded-xl border border-(--color-divider) bg-white"
    >
      <iframe
        v-if="isPdf"
        :src="`${previewUrl}#toolbar=0&navpanes=0&view=FitH`"
        :title="current.name"
        class="h-full min-h-64 w-full"
      />
      <pre
        v-else
        class="h-full max-h-80 overflow-auto whitespace-pre-wrap p-4 font-sans text-xs text-text-2"
        >{{ previewText }}</pre
      >
    </div>

    <!-- Uploaded: file chip -->
    <div
      v-if="current"
      class="group flex items-center gap-3 rounded-xl border border-(--color-divider) bg-(--color-bg) p-3"
    >
      <div
        class="flex h-11 w-9 shrink-0 items-end justify-center rounded-md bg-(--color-brand-soft) pb-1 text-[9px] font-bold tracking-wide text-brand-1"
        aria-hidden="true"
      >
        {{ ext }}
      </div>
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-medium text-text-1">{{ current.name }}</p>
        <p class="text-xs text-text-3">{{ size(current.size) }} · {{ updated }}</p>
      </div>
      <div class="flex shrink-0 gap-1">
        <button
          type="button"
          class="rounded-md px-2 py-1 text-xs text-text-2 hover:bg-(--color-bg-soft) hover:text-text-1 cursor-pointer"
          :disabled="busy === kind"
          @click="input?.click()"
        >
          {{ t('onboarding.replace') }}
        </button>
        <button
          type="button"
          class="rounded-md px-2 py-1 text-xs text-text-3 hover:bg-(--color-bg-soft) hover:text-(--match-red) cursor-pointer"
          :disabled="busy === kind"
          @click="remove(kind)"
        >
          {{ t('onboarding.remove') }}
        </button>
      </div>
    </div>

    <!-- Empty: drop zone -->
    <button
      v-else
      type="button"
      class="flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors cursor-pointer"
      :class="
        dragging
          ? 'border-brand-2 bg-(--color-brand-soft)'
          : 'border-(--color-divider) bg-(--color-bg) hover:border-(--color-border)'
      "
      :disabled="busy === kind"
      @click="input?.click()"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="drop"
    >
      <svg
        class="mb-2 h-6 w-6 text-text-3"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke-width="1.75"
          d="M12 16V4m0 0l-4 4m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2"
        />
      </svg>
      <span class="text-sm font-medium text-text-1">
        {{ busy === kind ? t('onboarding.uploading') : label }}
      </span>
      <span class="mt-1 text-xs text-text-3">{{ hint }}</span>
    </button>

    <input ref="input" type="file" class="hidden" :accept="PROFILE_ACCEPT" @change="pick" />
  </div>
</template>
