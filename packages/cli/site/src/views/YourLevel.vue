<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useCareerLevels, type CareerCompany } from '@/composables/useCareerLevels';
import { usePlacement } from '@/composables/usePlacement';
import { useProfile } from '@/composables/useProfile';
import {
  levelDisplayTitle,
  resumeBullets,
  rubricOn,
  type RubricResult,
} from '@/utils/levelPlacement';
import { rubricFor } from '@/data/levelRubrics';
import { RESUME_TEXT_ACCEPT, resumeFileToText } from '@/utils/resumeText';
import sampleResume from '@/data/sample-resume.txt?raw';

/*
 * Step 1 of the core loop: "Your level". A resume goes in, a place on a career
 * ladder comes out. English-only strings for now (hackathon demo).
 */

const router = useRouter();
const { data: career } = useCareerLevels();
const { placement, resumeText, placeFromText, correct, clear } = usePlacement();
const { uploadFile } = useProfile();

const busy = ref(false);
const error = ref<string | null>(null);
const pasteOpen = ref(false);
const pasted = ref('');
const dragging = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
const fileName = ref<string | null>(null);

/** A short pause so the result reads as "analysed" rather than instant. */
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function run(getText: () => Promise<string>, source: 'resume' | 'sample') {
  error.value = null;
  busy.value = true;
  try {
    const [text] = await Promise.all([getText(), pause(700)]);
    if (text.trim().length < 40)
      throw new Error('That resume looks empty. Try a different file or paste the text.');
    placeFromText(text, career.value, source);
    pasteOpen.value = false;
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Could not read that resume.';
  } finally {
    busy.value = false;
  }
}

function onFile(file: File | undefined) {
  if (!file) return;
  fileName.value = file.name;
  // Best effort: also keep the file in .learn/profile/ for /learn:match when the local server is running.
  void uploadFile('resume', file).catch(() => {});
  void run(() => resumeFileToText(file), 'resume');
}

function onDrop(e: DragEvent) {
  dragging.value = false;
  onFile(e.dataTransfer?.files?.[0]);
}

function useSample() {
  fileName.value = 'Sample resume (Jordan Rivera)';
  void run(async () => sampleResume, 'sample');
}

function usePasted() {
  fileName.value = 'Pasted text';
  void run(async () => pasted.value, 'resume');
}

function startOver() {
  clear();
  fileName.value = null;
}

/* --- Result --- */

const primary = computed<CareerCompany | null>(
  () => career.value.companies.find((c) => c.slug === placement.value?.company) ?? null,
);

const allLadders = computed(() => {
  const p = placement.value;
  if (!p) return [];
  const rows = [{ company: p.company, levelCode: p.levelCode }, ...p.equivalents];
  return rows
    .map((r) => ({ ...r, ladder: career.value.companies.find((c) => c.slug === r.company) }))
    .filter((r): r is typeof r & { ladder: CareerCompany } => !!r.ladder);
});

const confidenceLabel = computed(() => {
  switch (placement.value?.confidence) {
    case 'high':
      return { text: 'High confidence', color: 'var(--match-green)' };
    case 'medium':
      return { text: 'Medium confidence', color: 'var(--match-yellow)' };
    default:
      return { text: 'Rough guess', color: 'var(--match-red)' };
  }
});

const nextLevel = computed(() => {
  const c = primary.value;
  const p = placement.value;
  if (!c || !p) return null;
  const i = c.levels.findIndex((l) => l.code === p.levelCode);
  // Skip unnamed in-between steps so the suggestion is a real promotion (60 → 61 SDE II).
  for (let j = i + 1; j < c.levels.length; j++) {
    if (c.levels[j].title?.trim()) return c.levels[j];
  }
  return c.levels[i + 1] ?? null;
});

/* --- Level definitions: what each company expects, checked against the resume --- */

const defTabs = computed(() => {
  const p = placement.value;
  if (!p) return [];
  return [{ company: p.company, levelCode: p.levelCode }, ...p.equivalents]
    .filter((r) => rubricFor(r.company))
    .map((r) => ({ ...r, ladder: career.value.companies.find((c) => c.slug === r.company)! }))
    .filter((r) => !!r.ladder);
});
const defTab = ref('');
watch(
  () => placement.value?.company,
  (c) => (defTab.value = c ?? ''),
  { immediate: true },
);
const bullets = computed(() => (resumeText.value ? resumeBullets(resumeText.value) : []));
const defs = computed<RubricResult | null>(() => {
  const p = placement.value;
  if (!p) return null;
  if (defTab.value === p.company) return p.rubric ?? null;
  const tab = defTabs.value.find((t) => t.company === defTab.value);
  return tab ? rubricOn(tab.ladder, bullets.value, p.years, tab.levelCode) : null;
});
const defsCompany = computed(
  () => defTabs.value.find((t) => t.company === defTab.value)?.ladder ?? null,
);
const defsNow = computed(() => {
  const d = defs.value;
  const tab = defTabs.value.find((t) => t.company === defTab.value);
  if (!d || !tab) return null;
  const nextIdx = d.nextCode ? d.levels.findIndex((l) => l.code === d.nextCode) : d.levels.length;
  return d.levels[Math.max(0, nextIdx - 1)] ?? null;
});
/** The learner's level code on the selected definitions tab. */
const defsTabCode = computed(
  () => defTabs.value.find((t) => t.company === defTab.value)?.levelCode ?? '',
);
const defsNext = computed(
  () => defs.value?.levels.find((l) => l.code === defs.value?.nextCode) ?? null,
);

/* --- Correction --- */

const editing = ref(false);
const editCompany = ref('');
const editLevel = ref('');
watch(editing, (on) => {
  if (on && placement.value) {
    editCompany.value = placement.value.company;
    editLevel.value = placement.value.levelCode;
  }
});
const editLevels = computed(
  () => career.value.companies.find((c) => c.slug === editCompany.value)?.levels ?? [],
);
watch(editCompany, () => {
  if (!editLevels.value.some((l) => l.code === editLevel.value))
    editLevel.value = editLevels.value[0]?.code ?? '';
});
function saveEdit() {
  correct(career.value, editCompany.value, editLevel.value);
  editing.value = false;
}

function levelLabel(c: CareerCompany, code: string): string {
  const t = levelDisplayTitle(c, code);
  return t ? `${code} · ${t}` : code;
}

function goToTarget() {
  const p = placement.value;
  if (!p) return;
  void router.push({
    path: '/target',
    query: {
      company: p.company,
      level: p.levelCode,
      ...(nextLevel.value ? { to: nextLevel.value.code } : {}),
    },
  });
}
</script>

<template>
  <div class="mx-auto w-full max-w-4xl">
    <div class="mb-3 flex items-center gap-3">
      <span class="h-6 w-1 shrink-0 rounded-full bg-brand-2" />
      <h1>Your level</h1>
    </div>
    <p class="mb-8 max-w-2xl text-sm text-text-3">
      We read your resume and place you on a career ladder, so you can see the next promotion and
      what it takes to get there.
    </p>

    <p
      v-if="error"
      class="mb-6 rounded-xl border border-(--match-red) bg-(--color-bg) px-4 py-3 text-sm text-(--match-red)"
      role="alert"
    >
      {{ error }}
    </p>

    <!-- Input -->
    <section
      v-if="!placement && !busy"
      class="rounded-2xl border border-(--color-divider) bg-(--color-bg-soft) p-6 shadow-sm"
    >
      <div
        class="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors"
        :class="
          dragging
            ? 'border-brand-2 bg-(--color-brand-soft)'
            : 'border-(--color-divider) bg-(--color-bg)'
        "
        role="button"
        tabindex="0"
        @click="fileInput?.click()"
        @keydown.enter.prevent="fileInput?.click()"
        @dragover.prevent="dragging = true"
        @dragleave.prevent="dragging = false"
        @drop.prevent="onDrop"
      >
        <svg
          class="mb-3 h-10 w-10 text-text-3"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="1.5"
            d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5zM14 3v5h5M12 18v-6m0 0l-2.5 2.5M12 12l2.5 2.5"
          />
        </svg>
        <p class="text-base font-medium text-text-1">Drop your resume here or click to choose</p>
        <p class="mt-1 text-xs text-text-3">PDF, .txt or .md. It's read in your browser.</p>
        <input
          ref="fileInput"
          type="file"
          class="hidden"
          :accept="RESUME_TEXT_ACCEPT"
          @change="onFile(($event.target as HTMLInputElement).files?.[0])"
        />
      </div>

      <div class="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          class="cursor-pointer rounded-xl bg-brand-2 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-1"
          @click="useSample"
        >
          Use sample resume
        </button>
        <button
          type="button"
          class="cursor-pointer rounded-xl border border-(--color-divider) bg-(--color-bg) px-4 py-2.5 text-sm text-text-1 hover:border-brand-2"
          @click="pasteOpen = !pasteOpen"
        >
          {{ pasteOpen ? 'Hide' : 'Paste text instead' }}
        </button>
      </div>

      <form v-if="pasteOpen" class="mt-4" @submit.prevent="usePasted">
        <textarea
          v-model="pasted"
          rows="8"
          placeholder="Paste your resume or LinkedIn profile text"
          class="w-full rounded-xl border border-(--color-divider) bg-(--color-bg) p-3 text-sm text-text-1 placeholder:text-text-3 focus:border-brand-2 focus:outline-none"
        />
        <button
          type="submit"
          class="mt-2 cursor-pointer rounded-xl bg-brand-2 px-4 py-2 text-sm font-medium text-white hover:bg-brand-1 disabled:opacity-50"
          :disabled="pasted.trim().length < 40"
        >
          Find my level
        </button>
      </form>
    </section>

    <!-- Reading -->
    <section
      v-else-if="busy"
      class="flex flex-col items-center justify-center rounded-2xl border border-(--color-divider) bg-(--color-bg-soft) px-6 py-16 text-center"
      aria-live="polite"
    >
      <span
        class="mb-4 h-8 w-8 animate-spin rounded-full border-2 border-(--color-divider) border-t-brand-2"
      />
      <p class="text-sm text-text-2">Reading {{ fileName ?? 'your resume' }}…</p>
    </section>

    <!-- Result -->
    <template v-else-if="placement && primary">
      <section
        class="rounded-2xl border border-(--color-divider) bg-(--color-bg-soft) p-6 shadow-sm"
      >
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p class="text-xs font-medium uppercase tracking-wide text-text-3">You're at</p>
            <p class="mt-1 text-3xl font-semibold text-text-1">
              {{ placement.companyName }}
              <span class="text-brand-2">{{ placement.levelTitle || placement.levelCode }}</span>
            </p>
            <p class="mt-1 text-sm text-text-2">
              Level {{ placement.levelCode }} · {{ placement.bandName }} ·
              {{ placement.years }} years of experience
            </p>
          </div>
          <span
            class="rounded-full bg-(--color-bg) px-3 py-1 text-xs font-medium"
            :style="{ color: confidenceLabel.color }"
          >
            {{ confidenceLabel.text }}
          </span>
        </div>

        <!-- Ladders: the placed level on each company's ladder -->
        <div class="mt-6 space-y-4">
          <div v-for="row in allLadders" :key="row.company">
            <p class="mb-1.5 text-xs font-medium text-text-2">{{ row.ladder.name }}</p>
            <ol class="flex flex-wrap gap-1.5">
              <li
                v-for="l in row.ladder.levels"
                :key="l.code"
                class="rounded-lg border px-2.5 py-1 text-xs"
                :class="
                  l.code === row.levelCode
                    ? 'border-brand-2 bg-brand-2 font-semibold text-white'
                    : 'border-(--color-divider) bg-(--color-bg) text-text-3'
                "
                :title="levelLabel(row.ladder, l.code)"
              >
                {{ l.code
                }}<template
                  v-if="l.code === row.levelCode && levelDisplayTitle(row.ladder, l.code)"
                >
                  · {{ levelDisplayTitle(row.ladder, l.code) }}</template
                >
              </li>
            </ol>
          </div>
        </div>

        <!-- Evidence -->
        <div class="mt-6">
          <p class="mb-2 text-xs font-medium uppercase tracking-wide text-text-3">Why</p>
          <ul class="space-y-1.5">
            <li
              v-for="(e, i) in placement.evidence"
              :key="i"
              class="flex gap-2 text-sm text-text-2"
            >
              <span class="text-(--match-green)" aria-hidden="true">✓</span>{{ e }}
            </li>
          </ul>
        </div>

        <!-- Level definitions -->
        <div v-if="defs && defsNow" class="mt-6 border-t border-(--color-divider) pt-5">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p class="text-xs font-medium uppercase tracking-wide text-text-3">
              Checked against level definitions
            </p>
            <div class="flex gap-1" role="tablist" aria-label="Company">
              <button
                v-for="tab in defTabs"
                :key="tab.company"
                type="button"
                role="tab"
                :aria-selected="defTab === tab.company"
                class="cursor-pointer rounded-full border px-3 py-1 text-xs"
                :class="
                  defTab === tab.company
                    ? 'border-brand-2 bg-(--color-brand-soft) font-medium text-text-1'
                    : 'border-(--color-divider) bg-(--color-bg) text-text-2 hover:border-brand-2'
                "
                @click="defTab = tab.company"
              >
                {{ tab.ladder.name }}
              </button>
            </div>
          </div>

          <div class="grid gap-4 md:grid-cols-2">
            <!-- Current level -->
            <div class="rounded-xl border border-(--color-divider) bg-(--color-bg) p-4">
              <p class="text-xs text-text-3">Where you are</p>
              <p class="mb-3 text-sm font-semibold text-text-1">
                {{ defsCompany?.name }} {{ defsNow.title }}
                <span class="font-normal text-text-3"
                  >({{
                    defsTabCode && defsTabCode !== defsNow.code
                      ? `${defsNow.code}–${defsTabCode}`
                      : defsNow.code
                  }})</span
                >
              </p>
              <ul class="space-y-2">
                <li v-for="c in defsNow.criteria" :key="c.text" class="text-sm">
                  <span class="flex gap-2" :class="c.met ? 'text-text-1' : 'text-text-3'">
                    <span
                      :style="{ color: c.met ? 'var(--match-green)' : 'var(--match-red)' }"
                      aria-hidden="true"
                      >{{ c.met ? '✓' : '○' }}</span
                    >
                    {{ c.text }}
                  </span>
                  <span v-if="c.evidence" class="ml-5 block text-xs italic text-text-3"
                    >“{{ c.evidence }}”</span
                  >
                </li>
              </ul>
            </div>

            <!-- Next level -->
            <div v-if="defsNext" class="rounded-xl border border-brand-2 bg-(--color-bg) p-4">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <p class="text-xs text-text-3">Next promotion</p>
                  <p class="mb-3 text-sm font-semibold text-text-1">
                    {{ defsCompany?.name }} {{ defsNext.title }}
                    <span class="font-normal text-text-3">({{ defsNext.code }})</span>
                  </p>
                </div>
                <span
                  class="rounded-full bg-(--color-bg-soft) px-2.5 py-0.5 text-xs font-medium text-text-2"
                >
                  {{ defsNext.metCount }} of {{ defsNext.criteria.length }} shown
                </span>
              </div>
              <ul class="space-y-2">
                <li v-for="c in defsNext.criteria" :key="c.text" class="text-sm">
                  <span class="flex gap-2" :class="c.met ? 'text-text-1' : 'text-text-2'">
                    <span
                      :style="{ color: c.met ? 'var(--match-green)' : 'var(--match-red)' }"
                      aria-hidden="true"
                      >{{ c.met ? '✓' : '○' }}</span
                    >
                    {{ c.text }}
                  </span>
                  <span v-if="c.evidence" class="ml-5 block text-xs italic text-text-3"
                    >“{{ c.evidence }}”</span
                  >
                  <span v-else class="ml-5 block text-xs text-(--match-red)"
                    >Not on your resume yet</span
                  >
                </li>
                <li class="text-sm">
                  <span
                    class="flex gap-2"
                    :class="defsNext.yearsMet ? 'text-text-1' : 'text-text-2'"
                  >
                    <span
                      :style="{
                        color: defsNext.yearsMet ? 'var(--match-green)' : 'var(--match-yellow)',
                      }"
                      aria-hidden="true"
                      >{{ defsNext.yearsMet ? '✓' : '○' }}</span
                    >
                    {{ defsNext.minYears }}+ years of experience
                  </span>
                  <span class="ml-5 mt-1 flex items-center gap-2 text-xs text-text-3">
                    <span class="h-1.5 w-28 overflow-hidden rounded-full bg-(--color-divider)">
                      <span
                        class="block h-full rounded-full"
                        :style="{
                          width: `${Math.min(100, (placement.years / Math.max(defsNext.minYears, 0.1)) * 100)}%`,
                          background: defsNext.yearsMet
                            ? 'var(--match-green)'
                            : 'var(--match-yellow)',
                        }"
                      />
                    </span>
                    {{ placement.years }} of {{ defsNext.minYears }} years
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <p class="mt-3 text-xs text-text-3">
            Based on public sources, not the company's internal ladder:
            <template v-for="(src, i) in defs.sources" :key="src.url">
              <a
                :href="src.url"
                target="_blank"
                rel="noopener noreferrer"
                class="underline hover:text-brand-2"
                >{{ src.label }}</a
              ><template v-if="i < defs.sources.length - 1"> · </template>
            </template>
          </p>
        </div>

        <!-- Correction -->
        <div class="mt-6 border-t border-(--color-divider) pt-4">
          <button
            v-if="!editing"
            type="button"
            class="cursor-pointer text-sm text-text-2 underline decoration-dotted underline-offset-4 hover:text-brand-2"
            @click="editing = true"
          >
            Not quite right? Set your level
          </button>
          <form v-else class="flex flex-wrap items-center gap-2" @submit.prevent="saveEdit">
            <select
              v-model="editCompany"
              aria-label="Company"
              class="rounded-xl border border-(--color-divider) bg-(--color-bg) px-3 py-2 text-sm text-text-1"
            >
              <option v-for="c in career.companies" :key="c.slug" :value="c.slug">
                {{ c.name }}
              </option>
            </select>
            <select
              v-model="editLevel"
              aria-label="Level"
              class="rounded-xl border border-(--color-divider) bg-(--color-bg) px-3 py-2 text-sm text-text-1"
            >
              <option v-for="l in editLevels" :key="l.code" :value="l.code">
                {{ levelLabel(career.companies.find((c) => c.slug === editCompany)!, l.code) }}
              </option>
            </select>
            <button
              type="submit"
              class="cursor-pointer rounded-xl bg-brand-2 px-4 py-2 text-sm font-medium text-white hover:bg-brand-1"
            >
              Save
            </button>
            <button
              type="button"
              class="cursor-pointer px-2 text-sm text-text-3"
              @click="editing = false"
            >
              Cancel
            </button>
          </form>
        </div>
      </section>

      <div class="mt-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          class="cursor-pointer text-sm text-text-3 hover:text-text-1"
          @click="startOver"
        >
          ← Use a different resume
        </button>
        <button
          type="button"
          class="cursor-pointer rounded-xl bg-brand-2 px-5 py-3 text-sm font-medium text-white shadow-sm hover:bg-brand-1"
          @click="goToTarget"
        >
          Set your target<template v-if="nextLevel"
            >: {{ primary.name }} {{ nextLevel.title || nextLevel.code }}</template
          >
          →
        </button>
      </div>
    </template>
  </div>
</template>
