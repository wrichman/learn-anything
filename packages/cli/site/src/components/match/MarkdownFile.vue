<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from '@/composables/useI18n';
import { loadFileContent, getDataVersion } from '@/composables/useTopicData';
import { renderMarkdown } from '@/utils/markdown';

/** Renders a topic markdown file (`path`, an API path) or a markdown string (`source`). */
const props = defineProps<{ path?: string; source?: string }>();

const { t } = useI18n();
const html = ref('');
const loading = ref(false);

watch(
  () => [props.path, props.source, getDataVersion()] as const,
  async ([path, source]) => {
    if (source !== undefined) {
      html.value = renderMarkdown(source);
      return;
    }
    if (!path) return;
    loading.value = true;
    const md = await loadFileContent(path);
    // Ignore a stale response if the path changed while loading.
    if (path !== props.path) return;
    html.value = md ? renderMarkdown(md) : '';
    loading.value = false;
  },
  { immediate: true },
);
</script>

<template>
  <p v-if="loading && !html" class="text-xs text-text-3">{{ t('lesson.loading') }}</p>
  <div v-else class="prose-content text-sm [&_h1]:!mt-0 [&_h1]:!text-xl [&_h2]:!text-lg">
    <!-- eslint-disable-next-line vue/no-v-html -- renderMarkdown sanitizes with DOMPurify -->
    <div v-html="html" />
  </div>
</template>
