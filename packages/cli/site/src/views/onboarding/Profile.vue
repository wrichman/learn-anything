<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import OnboardingShell from '@/components/onboarding/OnboardingShell.vue';
import ResumePaper from '@/components/onboarding/ResumePaper.vue';
import FloatingCheck from '@/components/onboarding/FloatingCheck.vue';
import CheckBadge from '@/components/onboarding/CheckBadge.vue';
import LinkedInGlyph from '@/components/onboarding/LinkedInGlyph.vue';
import { isValidLinkedIn, shortLinkedIn, useOnboarding } from '@/composables/useOnboarding';
import { usePlacement } from '@/composables/usePlacement';
import { useCareerLevels } from '@/composables/useCareerLevels';
import { useProfile } from '@/composables/useProfile';
import { resumeFileToText } from '@/utils/resumeText';
import sampleResume from '@/data/sample-resume.txt?raw';

const router = useRouter();
const { profile, setResume, setLinkedIn } = useOnboarding();
const { placement, placeFromText } = usePlacement();
const { data: career } = useCareerLevels();
const { uploadText } = useProfile();

type Phase = 'empty' | 'parsing' | 'parsed' | 'error';
const phase = ref<Phase>(profile.value.resumeText ? 'parsed' : 'empty');
const errorText = ref('');
const fileInput = ref<HTMLInputElement | null>(null);
const dragging = ref(false);

const linkedin = computed({
  get: () => profile.value.linkedin,
  set: (v: string) => setLinkedIn(v),
});

const parsed = computed(() => phase.value === 'parsed');
const canContinue = computed(() => parsed.value || isValidLinkedIn(linkedin.value));
const foundOnResume = computed(() => parsed.value && profile.value.linkedinFromResume);

const skillsFound = computed(() => {
  const m = /skills\s*:?\s*\n?([^\n]+)/i.exec(profile.value.resumeText);
  return m ? m[1].split(/[,·|]/).filter((s) => s.trim()).length : 0;
});

async function read(text: string, fileName: string | null) {
  phase.value = 'parsing';
  errorText.value = '';
  // A short beat so the "reading" state registers, even for instant .txt files.
  await new Promise((r) => setTimeout(r, 900));
  if (text.trim().length < 40) throw new Error('short');
  setResume(text, fileName);
  placeFromText(text, career.value, fileName ? 'resume' : 'sample');
  void uploadText('resume', text).catch(() => {}); // best effort: lets /target read it too
  phase.value = 'parsed';
}

async function onFile(file: File | undefined) {
  if (!file) return;
  try {
    const text = await resumeFileToText(file);
    await read(text, file.name);
  } catch (e) {
    phase.value = 'error';
    errorText.value =
      e instanceof Error && e.message !== 'short'
        ? e.message
        : "We couldn't read that file. Try a PDF, or paste your LinkedIn link instead.";
  }
}

function onPick(e: Event) {
  void onFile((e.target as HTMLInputElement).files?.[0]);
  (e.target as HTMLInputElement).value = '';
}

function onDrop(e: DragEvent) {
  dragging.value = false;
  void onFile(e.dataTransfer?.files?.[0]);
}

function useSample() {
  void read(sampleResume, 'Sample_Resume.txt');
}

const buttonLabel = computed(() =>
  phase.value === 'parsing' ? 'Reading your resume…' : parsed.value ? 'Replace resume' : 'Upload your resume',
);
</script>

<template>
  <OnboardingShell
    :step="1"
    title="Your profile"
    subtitle="A resume or your LinkedIn link is all we need."
    :can-continue="canContinue"
    @back="router.push('/welcome')"
    @continue="router.push('/welcome/role')"
  >
    <template #caption>
      <p v-if="parsed" class="text-sm text-(--color-text-2)">Resume read · {{ placement?.years ?? 0 }} yrs · {{ skillsFound }} skills</p>
      <p v-else-if="phase === 'parsing'" class="text-sm text-(--color-text-2)">Reading your resume…</p>
      <p v-else class="text-sm text-(--color-text-2)">Upload once. We'll find your level, your gaps and your mentors.</p>
    </template>

    <template #left>
      <div v-if="phase === 'parsing' || parsed" class="relative w-full max-w-[400px] pb-10">
        <ResumePaper :text="profile.resumeText || sampleResume" :loading="phase === 'parsing'" :checked="parsed" />
        <template v-if="parsed">
          <div v-if="profile.linkedin" class="ob-pop absolute right-[-28px] bottom-[-4px] left-10" style="animation-delay: 120ms">
            <FloatingCheck label="LinkedIn" :value="shortLinkedIn(profile.linkedin)">
              <template #icon><LinkedInGlyph class="h-5 w-5" /></template>
            </FloatingCheck>
          </div>
          <div v-if="placement" class="ob-pop absolute top-[34%] -left-12" style="animation-delay: 180ms">
            <FloatingCheck chip :value="`${placement.years} yrs experience`" />
          </div>
          <div v-if="skillsFound" class="ob-pop absolute top-[58%] -right-10" style="animation-delay: 240ms">
            <FloatingCheck chip :value="`${skillsFound} skills found`" />
          </div>
        </template>
      </div>
      <div v-else class="w-full max-w-[400px]">
        <p class="text-[28px] font-medium leading-[1.3] tracking-[-0.02em]">
          Upload once. We'll find your level, your gaps and the mentors who can close them.
        </p>
        <ul class="mt-9 space-y-4 p-0">
          <li
            v-for="t in ['Your current level', 'Your skill gaps for the role you want', 'Courses from mentors who\'ve done it']"
            :key="t"
            class="flex list-none items-center gap-3 text-[15px] text-(--color-text-2)"
          >
            <CheckBadge :size="22" />{{ t }}
          </li>
        </ul>
      </div>
    </template>

    <!-- Resume -->
    <div
      class="flex flex-col items-center rounded-2xl transition-colors"
      :class="dragging ? 'bg-(--color-brand-soft)' : ''"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="onDrop"
    >
      <div class="relative flex h-[120px] w-[120px] items-center justify-center rounded-full bg-(--color-bg-soft)">
        <svg class="h-12 w-12 text-(--color-text-3)" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5zM14 3v5h5M9 13h6M9 17h4" />
        </svg>
        <span
          class="absolute right-1.5 bottom-1.5 flex h-9 w-9 items-center justify-center rounded-full text-white ring-4 ring-(--color-bg)"
          :class="phase === 'error' ? 'bg-(--match-red)' : phase === 'parsing' ? 'bg-(--color-text-3)' : 'bg-(--color-brand-2)'"
        >
          <svg v-if="parsed" class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          <svg v-else-if="phase === 'parsing'" class="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12a9 9 0 11-6.2-8.6" /></svg>
          <svg v-else-if="phase === 'error'" class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16v.01" /></svg>
          <svg v-else class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
        </span>
      </div>

      <input ref="fileInput" type="file" accept=".pdf,.txt,.md" class="hidden" @change="onPick" />
      <button
        type="button"
        class="mt-6 flex h-11 w-full items-center justify-center rounded-full border border-(--color-border) bg-(--color-bg) text-[15px] font-medium transition-colors hover:bg-(--color-bg-soft) disabled:cursor-wait disabled:text-(--color-text-2)"
        :disabled="phase === 'parsing'"
        @click="fileInput?.click()"
      >
        {{ buttonLabel }}
      </button>

      <div v-if="parsed" class="mt-3 text-center">
        <p class="text-sm font-medium">{{ profile.fileName }}</p>
        <p class="mt-0.5 text-sm text-(--color-text-3)">Resume uploaded</p>
      </div>
      <p v-else class="mt-3 text-sm text-(--color-text-3)">
        PDF, .txt or .md ·
        <button type="button" class="font-medium text-(--color-brand-2) hover:text-(--color-brand-1)" @click="useSample">
          try a sample resume
        </button>
      </p>

      <div
        v-if="phase === 'error'"
        role="alert"
        class="mt-4 flex w-full items-start gap-2.5 rounded-lg border border-(--match-red)/40 bg-[rgba(197,48,48,0.06)] px-3.5 py-3 text-sm leading-snug text-(--match-red)"
      >
        {{ errorText }}
      </div>
    </div>

    <div class="my-7 flex items-center gap-3">
      <span class="h-px flex-1 bg-(--color-divider)" />
      <span class="text-xs font-medium text-(--color-text-3)">OR</span>
      <span class="h-px flex-1 bg-(--color-divider)" />
    </div>

    <!-- LinkedIn -->
    <label for="ob-linkedin" class="ob-label">Your LinkedIn profile</label>
    <div class="relative">
      <LinkedInGlyph class="pointer-events-none absolute top-1/2 left-3.5 h-[18px] w-[18px] -translate-y-1/2 text-(--color-text-3)" />
      <input id="ob-linkedin" v-model.trim="linkedin" class="ob-input" placeholder="linkedin.com/in/your-name" autocomplete="url" />
    </div>
    <p v-if="foundOnResume" class="mt-2 flex items-center gap-1.5 text-[13px] text-(--color-text-2)">
      <svg class="h-3.5 w-3.5 text-(--color-brand-2)" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      Found on your resume
    </p>
  </OnboardingShell>
</template>
