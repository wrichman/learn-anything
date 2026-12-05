<script setup lang="ts">
import CompanyLogo from '@/components/career/CompanyLogo.vue';
import CompanySelect from '@/components/career/CompanySelect.vue';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from '@/composables/useI18n';
import { useProfile } from '@/composables/useProfile';
import { useCareerLevels } from '@/composables/useCareerLevels';
import { listAllTopics, loadMatch, loadTopic, getDataVersion } from '@/composables/useTopicData';
import ProfileUpload from '@/components/match/ProfileUpload.vue';
import LevelTrack from '@/components/career/LevelTrack.vue';

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const { files, linkedinUrl, error, busy, refresh, uploadText, saveLinkedinUrl } = useProfile();
const { data: career } = useCareerLevels();

onMounted(refresh);

/* --- Career track (topic) --- */

const courseTopics = computed(
  () => new Set(career.value.companies.map((c) => c.courseTopic).filter(Boolean)),
);

/** Career courses first, then other topics. */
/** Track picker: career-track topics show their company's logo. */
const trackOptions = computed(() =>
  topics.value.map((tp) => {
    const co = career.value.companies.find((c) => c.courseTopic === tp.slug) ?? null;
    return {
      value: tp.slug,
      label: tp.name,
      hint: co ? `${co.name} · ${t('career.track')}` : undefined,
      company: co,
    };
  }),
);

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

const company = computed(
  () => career.value.companies.find((c) => c.courseTopic === topic.value) ?? null,
);

const totals = computed(() => {
  const out = { green: 0, yellow: 0, red: 0 };
  const m = match.value;
  const state = topic.value ? loadTopic(topic.value) : null;
  if (!m || !state) return out;
  for (const d of state.domains) {
    for (const c of d.concepts) {
      const r = m.concepts[c.slug]?.rating;
      if (r === 'green' || r === 'yellow' || r === 'red') out[r]++;
    }
  }
  return out;
});

/* --- Profile status --- */

const hasResume = computed(() => files.value.some((f) => f.kind === 'resume'));
const linkedinFile = computed(() => files.value.find((f) => f.kind === 'linkedin') ?? null);
const hasLinkedin = computed(() => !!linkedinUrl.value || !!linkedinFile.value);
const hasAnyProfile = computed(() => files.value.length > 0);

/* --- LinkedIn link --- */

const urlDraft = ref('');
const editingUrl = ref(false);
watch(
  linkedinUrl,
  (url) => {
    urlDraft.value = url ?? '';
    editingUrl.value = !url;
  },
  { immediate: true },
);

async function saveUrl() {
  const value = urlDraft.value.trim();
  if (await saveLinkedinUrl(value || null)) editingUrl.value = !value;
}

const linkedinHandle = computed(() => {
  const url = linkedinUrl.value;
  if (!url) return '';
  return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
});

/* --- LinkedIn details (PDF export or pasted text) --- */

const detailsMode = ref<'pdf' | 'paste'>('pdf');
const pasted = ref('');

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
  <div class="mx-auto w-full max-w-5xl">
    <div class="flex items-center gap-3 mb-3">
      <span class="w-1 h-6 rounded-full bg-brand-2 shrink-0" />
      <h1>{{ t('onboarding.title') }}</h1>
    </div>
    <p class="mb-8 max-w-2xl text-sm text-text-3">{{ t('onboarding.subtitle') }}</p>

    <p
      v-if="error"
      class="mb-6 rounded-xl border border-(--match-red) bg-(--color-bg) px-4 py-3 text-sm text-(--match-red)"
      role="alert"
    >
      {{ error }}
    </p>

    <!-- Step 1: profile sources, side by side -->
    <div class="grid gap-5 md:grid-cols-2">
      <!-- Resume -->
      <section
        class="flex flex-col rounded-2xl border border-(--color-divider) bg-(--color-bg-soft) p-6 shadow-sm"
      >
        <header class="mb-5 flex items-start gap-3">
          <span
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-(--color-bg) text-text-2 shadow-sm"
            aria-hidden="true"
          >
            <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="1.75"
                d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5zM14 3v5h5M9 13h6M9 17h4"
              />
            </svg>
          </span>
          <div class="min-w-0 flex-1">
            <h2 class="!m-0 !border-0 !p-0 text-base font-semibold text-text-1">
              {{ t('onboarding.resumeTitle') }}
            </h2>
            <p class="mt-0.5 text-sm text-text-2">{{ t('onboarding.resumeBody') }}</p>
          </div>
          <span
            class="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
            :class="
              hasResume ? 'bg-(--color-bg) text-(--match-green)' : 'bg-(--color-bg) text-text-3'
            "
          >
            {{ hasResume ? t('onboarding.added') : t('onboarding.required') }}
          </span>
        </header>
        <div class="flex-1">
          <ProfileUpload
            kind="resume"
            preview
            :label="t('onboarding.resumeDrop')"
            :hint="t('onboarding.fileTypes')"
          />
        </div>
      </section>

      <!-- LinkedIn -->
      <section
        class="flex flex-col rounded-2xl border border-(--color-divider) bg-(--color-bg-soft) p-6 shadow-sm"
      >
        <header class="mb-5 flex items-start gap-3">
          <span
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-(--color-bg) text-text-2 shadow-sm"
            aria-hidden="true"
          >
            <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="1.75"
                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM4 21a8 8 0 0116 0"
              />
            </svg>
          </span>
          <div class="min-w-0 flex-1">
            <h2 class="!m-0 !border-0 !p-0 text-base font-semibold text-text-1">
              {{ t('onboarding.linkedinTitle') }}
            </h2>
            <p class="mt-0.5 text-sm text-text-2">{{ t('onboarding.linkedinBody') }}</p>
          </div>
          <span
            class="shrink-0 rounded-full bg-(--color-bg) px-2.5 py-0.5 text-[11px] font-medium"
            :class="hasLinkedin ? 'text-(--match-green)' : 'text-text-3'"
          >
            {{ hasLinkedin ? t('onboarding.added') : t('onboarding.optional') }}
          </span>
        </header>

        <!-- Profile link -->
        <label class="mb-1.5 block text-xs font-medium text-text-2" for="linkedin-url">
          {{ t('onboarding.linkedinUrl') }}
        </label>
        <div
          v-if="linkedinUrl && !editingUrl"
          class="flex items-center gap-2 rounded-xl border border-(--color-divider) bg-(--color-bg) px-3 py-2.5"
        >
          <a
            :href="linkedinUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="min-w-0 flex-1 truncate text-sm text-text-1 hover:text-brand-2"
          >
            {{ linkedinHandle }} ↗
          </a>
          <button
            type="button"
            class="rounded-md px-2 py-1 text-xs text-text-2 hover:bg-(--color-bg-soft) hover:text-text-1 cursor-pointer"
            @click="editingUrl = true"
          >
            {{ t('onboarding.edit') }}
          </button>
        </div>
        <form v-else class="flex gap-2" @submit.prevent="saveUrl">
          <input
            id="linkedin-url"
            v-model="urlDraft"
            type="url"
            inputmode="url"
            autocomplete="url"
            placeholder="https://www.linkedin.com/in/your-name/"
            class="min-w-0 flex-1 rounded-xl border border-(--color-divider) bg-(--color-bg) px-3 py-2.5 text-sm text-text-1 placeholder:text-text-3 focus:border-brand-2 focus:outline-none"
          />
          <button
            type="submit"
            class="shrink-0 rounded-xl bg-brand-2 px-4 text-sm font-medium text-white hover:bg-brand-1 disabled:opacity-50 cursor-pointer"
            :disabled="busy === 'linkedin'"
          >
            {{ t('onboarding.save') }}
          </button>
        </form>
        <p class="mt-1.5 text-xs text-text-3">{{ t('onboarding.linkedinUrlNote') }}</p>

        <!-- Profile details: PDF export or pasted text -->
        <div class="mt-5 border-t border-(--color-divider) pt-4">
          <div class="mb-3 flex items-center justify-between gap-2">
            <p class="text-xs font-medium text-text-2">{{ t('onboarding.linkedinDetails') }}</p>
            <div
              v-if="!linkedinFile"
              class="inline-flex rounded-lg border border-(--color-divider) bg-(--color-bg) p-0.5"
              role="group"
            >
              <button
                v-for="m in ['pdf', 'paste'] as const"
                :key="m"
                type="button"
                class="rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                :class="
                  detailsMode === m
                    ? 'bg-(--color-bg-soft) text-brand-2'
                    : 'text-text-3 hover:text-text-1'
                "
                :aria-pressed="detailsMode === m"
                @click="detailsMode = m"
              >
                {{ m === 'pdf' ? t('onboarding.linkedinPdf') : t('onboarding.linkedinPaste') }}
              </button>
            </div>
          </div>

          <template v-if="linkedinFile || detailsMode === 'pdf'">
            <ProfileUpload
              kind="linkedin"
              :label="t('onboarding.linkedinDrop')"
              :hint="t('onboarding.linkedinPdfHowTo')"
            />
          </template>
          <template v-else>
            <textarea
              v-model="pasted"
              rows="4"
              class="w-full rounded-xl border border-(--color-divider) bg-(--color-bg) p-3 text-sm text-text-1 placeholder:text-text-3 focus:border-brand-2 focus:outline-none"
              :placeholder="t('onboarding.pastePlaceholder')"
            />
            <button
              type="button"
              class="mt-2 rounded-xl bg-brand-2 px-4 py-2 text-sm font-medium text-white hover:bg-brand-1 disabled:opacity-50 cursor-pointer"
              :disabled="busy === 'linkedin' || pasted.trim().length === 0"
              @click="savePasted"
            >
              {{ busy === 'linkedin' ? t('onboarding.uploading') : t('onboarding.savePasted') }}
            </button>
          </template>
        </div>
      </section>
    </div>

    <!-- Step 2: match + live track preview -->
    <section
      class="mt-5 rounded-2xl border border-(--color-divider) bg-(--color-bg-soft) p-6 shadow-sm"
    >
      <div class="grid gap-8" :class="company ? 'md:grid-cols-[1fr_220px]' : ''">
        <div class="min-w-0">
          <h2 class="!m-0 !border-0 !p-0 text-base font-semibold text-text-1">
            {{ t('onboarding.matchTitle') }}
          </h2>
          <p class="mt-0.5 mb-5 text-sm text-text-2">{{ t('onboarding.matchBody') }}</p>

          <label class="block text-xs font-medium text-text-2" for="track">
            {{ t('onboarding.track') }}
          </label>
          <CompanySelect
            id="track"
            v-model="topic"
            class="mt-1.5 mb-4"
            :label="t('onboarding.track')"
            :options="trackOptions"
          />

          <div
            class="flex items-center justify-between gap-3 rounded-xl border border-(--color-divider) bg-(--color-bg) px-4 py-3"
          >
            <code class="truncate text-sm text-text-1">{{ command }}</code>
            <button
              type="button"
              class="shrink-0 rounded-md px-2.5 py-1 text-xs font-medium text-brand-1 hover:bg-(--color-brand-soft) cursor-pointer"
              @click="copy"
            >
              {{ copied ? t('match.copied') : t('onboarding.copy') }}
            </button>
          </div>
          <p v-if="!hasAnyProfile" class="mt-2 text-xs text-(--match-yellow)">
            {{ t('onboarding.needProfile') }}
          </p>
          <p class="mt-2 text-xs text-text-3">{{ t('onboarding.runHint') }}</p>

          <!-- Result -->
          <div
            v-if="match"
            class="mt-6 rounded-xl border border-(--color-divider) bg-(--color-bg) p-4"
          >
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p class="text-sm font-medium text-text-1">
                  {{ t('onboarding.matched') }} {{ match.created }}
                </p>
                <p v-if="match.currentLevel" class="mt-0.5 text-xs text-text-2">
                  {{ t('match.currentLevel') }} <strong>{{ match.currentLevel }}</strong>
                  <template v-if="match.targetLevel">
                    → {{ t('match.target') }} <strong>{{ match.targetLevel }}</strong></template
                  >
                </p>
              </div>
              <button
                type="button"
                class="rounded-xl bg-brand-2 px-4 py-2 text-sm font-medium text-white hover:bg-brand-1 cursor-pointer"
                @click="openPlan"
              >
                {{ t('onboarding.seePlan') }}
              </button>
            </div>
            <div class="mt-3 flex flex-wrap gap-2">
              <span
                v-for="r in ['green', 'yellow', 'red'] as const"
                :key="r"
                class="inline-flex items-center gap-1.5 rounded-full bg-(--color-bg-soft) px-2.5 py-1 text-xs text-text-2"
              >
                <span class="h-2 w-2 rounded-full" :style="{ background: `var(--match-${r})` }" />
                <strong class="tabular-nums text-text-1">{{ totals[r] }}</strong>
                {{ t(`match.${r}`) }}
              </span>
            </div>
            <p v-if="match.summary" class="mt-3 text-sm text-text-2">{{ match.summary }}</p>
          </div>
        </div>

        <!-- Live track preview with the you-are-here line -->
        <aside v-if="company" class="min-w-0">
          <p class="mb-2 text-xs font-semibold uppercase tracking-wide text-text-2">
            <CompanyLogo :company="company" size="xs" class="mr-1 align-[-3px]" />
            {{ company.name }} · {{ t('career.track') }}
          </p>
          <LevelTrack
            :company="company"
            :currency="career.currency"
            :default-location="career.defaultLocation"
            :unit="26"
            compact
          />
        </aside>
      </div>
    </section>

    <p class="mt-6 text-xs text-text-3">{{ t('onboarding.privacy') }}</p>
  </div>
</template>
