<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from '@/composables/useI18n';
import { useProfile } from '@/composables/useProfile';
import { useCareerLevels } from '@/composables/useCareerLevels';
import { listAllTopics, loadMatch, getDataVersion } from '@/composables/useTopicData';
import ProfileUpload from '@/components/match/ProfileUpload.vue';

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const { files, error, busy, refresh, uploadText } = useProfile();
const { data: career } = useCareerLevels();

onMounted(refresh);

/* --- Career track (topic) --- */

const courseTopics = computed(
  () => new Set(career.value.companies.map((c) => c.courseTopic).filter(Boolean)),
);

/** Career courses first, then other topics. */
const topics = computed(() => {
  void getDataVersion();
  return [...listAllTopics()].sort(
    (a, b) => Number(courseTopics.value.has(b.slug)) - Number(courseTopics.value.has(a.slug)),
  );
});

const topic = ref<string>(typeof route.query.topic === 'string' ? route.query.topic : '');
watch(
  topics,
  (list) => {
    if (!list.some((tp) => tp.slug === topic.value)) topic.value = list[0]?.slug ?? '';
  },
  { immediate: true },
);

const match = computed(() => {
  void getDataVersion();
  return topic.value ? loadMatch(topic.value) : null;
});

/* --- LinkedIn --- */

const linkedinMode = ref<'pdf' | 'paste'>('pdf');
const pasted = ref('');
const hasLinkedin = computed(() => files.value.some((f) => f.kind === 'linkedin'));
const hasAnyProfile = computed(() => files.value.length > 0);

async function savePasted() {
  if (pasted.value.trim().length < 40) {
    error.value = t('onboarding.pasteTooShort');
    return;
  }
  if (await uploadText('linkedin', pasted.value)) pasted.value = '';
}

/* --- Command --- */

const command = computed(() => `/learn:match ${topic.value}`);
const copied = ref(false);
async function copy() {
  try {
    await navigator.clipboard.writeText(command.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 1500);
  } catch {
    copied.value = false;
  }
}

function openPlan() {
  void router.push({ path: `/topics/${topic.value}`, query: { view: 'match' } });
}
</script>

<template>
  <div class="mx-auto w-full max-w-3xl">
    <div class="flex items-center gap-3 mb-4">
      <span class="w-1 h-6 rounded-full bg-brand-2 shrink-0" />
      <h1>{{ t('onboarding.title') }}</h1>
    </div>
    <p class="text-sm text-text-3 mb-8">{{ t('onboarding.subtitle') }}</p>

    <p
      v-if="error"
      class="mb-6 rounded-lg border border-(--match-red) px-4 py-3 text-sm text-(--match-red)"
      role="alert"
    >
      {{ error }}
    </p>

    <ol class="space-y-6">
      <!-- 1. Resume -->
      <li class="rounded-xl border border-(--color-divider) bg-(--color-bg-soft) p-6">
        <h2 class="!m-0 !border-0 !p-0 text-base font-semibold text-text-1">
          1. {{ t('onboarding.resumeTitle') }}
        </h2>
        <p class="mt-1 mb-4 text-sm text-text-2">{{ t('onboarding.resumeBody') }}</p>
        <ProfileUpload
          kind="resume"
          :label="t('onboarding.resumeDrop')"
          :hint="t('onboarding.fileTypes')"
        />
      </li>

      <!-- 2. LinkedIn -->
      <li class="rounded-xl border border-(--color-divider) bg-(--color-bg-soft) p-6">
        <h2 class="!m-0 !border-0 !p-0 text-base font-semibold text-text-1">
          2. {{ t('onboarding.linkedinTitle') }}
        </h2>
        <p class="mt-1 mb-4 text-sm text-text-2">{{ t('onboarding.linkedinBody') }}</p>

        <div
          v-if="!hasLinkedin"
          class="mb-4 inline-flex rounded-lg border border-(--color-divider) bg-(--color-bg) p-0.5"
          role="group"
        >
          <button
            v-for="m in ['pdf', 'paste'] as const"
            :key="m"
            type="button"
            class="rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer"
            :class="
              linkedinMode === m
                ? 'bg-(--color-bg-soft) text-brand-2'
                : 'text-text-3 hover:text-text-1'
            "
            :aria-pressed="linkedinMode === m"
            @click="linkedinMode = m"
          >
            {{ m === 'pdf' ? t('onboarding.linkedinPdf') : t('onboarding.linkedinPaste') }}
          </button>
        </div>

        <template v-if="hasLinkedin || linkedinMode === 'pdf'">
          <p v-if="!hasLinkedin" class="mb-3 text-xs text-text-3">
            {{ t('onboarding.linkedinPdfHowTo') }}
          </p>
          <ProfileUpload
            kind="linkedin"
            :label="t('onboarding.linkedinDrop')"
            :hint="t('onboarding.fileTypes')"
          />
        </template>
        <template v-else>
          <textarea
            v-model="pasted"
            rows="8"
            class="w-full rounded-lg border border-(--color-divider) bg-(--color-bg) p-3 text-sm text-text-1"
            :placeholder="t('onboarding.pastePlaceholder')"
          />
          <button
            type="button"
            class="mt-3 rounded-lg bg-brand-2 px-4 py-2 text-sm font-medium text-white hover:bg-brand-1 disabled:opacity-50 cursor-pointer"
            :disabled="busy === 'linkedin' || pasted.trim().length === 0"
            @click="savePasted"
          >
            {{ busy === 'linkedin' ? t('onboarding.uploading') : t('onboarding.savePasted') }}
          </button>
        </template>
      </li>

      <!-- 3. Match -->
      <li class="rounded-xl border border-(--color-divider) bg-(--color-bg-soft) p-6">
        <h2 class="!m-0 !border-0 !p-0 text-base font-semibold text-text-1">
          3. {{ t('onboarding.matchTitle') }}
        </h2>
        <p class="mt-1 mb-4 text-sm text-text-2">{{ t('onboarding.matchBody') }}</p>

        <label class="block text-xs font-medium text-text-2" for="track">
          {{ t('onboarding.track') }}
        </label>
        <select
          id="track"
          v-model="topic"
          class="mt-1 mb-4 w-full rounded-md border border-(--color-divider) bg-(--color-bg) px-3 py-2 text-sm text-text-1 cursor-pointer"
        >
          <option v-for="tp in topics" :key="tp.slug" :value="tp.slug">{{ tp.name }}</option>
        </select>

        <div
          class="flex items-center justify-between gap-3 rounded-lg border border-(--color-divider) bg-(--color-bg) px-4 py-3"
        >
          <code class="truncate text-sm text-text-1">{{ command }}</code>
          <button
            type="button"
            class="shrink-0 rounded-md px-2.5 py-1 text-xs text-brand-1 hover:bg-(--color-brand-soft) cursor-pointer"
            @click="copy"
          >
            {{ copied ? t('match.copied') : t('onboarding.copy') }}
          </button>
        </div>
        <p v-if="!hasAnyProfile" class="mt-2 text-xs text-(--match-yellow)">
          {{ t('onboarding.needProfile') }}
        </p>
        <p class="mt-2 text-xs text-text-3">{{ t('onboarding.runHint') }}</p>

        <div
          v-if="match"
          class="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-(--match-green) px-4 py-3"
        >
          <p class="text-sm text-text-1">
            {{ t('onboarding.matched') }} {{ match.created }}
            <span v-if="match.currentLevel" class="text-text-2">
              · {{ t('match.currentLevel') }} {{ match.currentLevel }}</span
            >
          </p>
          <button
            type="button"
            class="rounded-lg bg-brand-2 px-4 py-2 text-sm font-medium text-white hover:bg-brand-1 cursor-pointer"
            @click="openPlan"
          >
            {{ t('onboarding.seePlan') }}
          </button>
        </div>
      </li>
    </ol>

    <p class="mt-6 text-xs text-text-3">{{ t('onboarding.privacy') }}</p>
  </div>
</template>
