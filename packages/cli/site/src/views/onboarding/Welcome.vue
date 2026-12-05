<script setup lang="ts">
import { useRouter } from 'vue-router';
import OnboardingShell from '@/components/onboarding/OnboardingShell.vue';

const router = useRouter();
</script>

<template>
  <OnboardingShell centered hide-footer>
    <template #caption>
      <p class="text-sm text-(--color-text-2)">Your level, your gaps, and mentors who can close them.</p>
    </template>

    <template #left>
      <div class="w-full max-w-[400px]">
        <div class="ob-card p-4">
          <p class="text-xs font-medium text-(--color-text-3)">Your level</p>
          <div class="mt-3 flex gap-1.5">
            <div
              v-for="l in ['L4', 'L5', 'L6', 'L7']"
              :key="l"
              class="flex h-9 flex-1 items-center justify-center rounded-md text-xs font-semibold"
              :class="
                l === 'L5'
                  ? 'bg-(--color-brand-soft) text-(--color-text-1) font-semibold'
                  : l === 'L6'
                    ? 'border border-dashed border-(--color-brand-2) bg-(--color-bg) text-(--color-brand-2)'
                    : 'bg-(--color-bg-soft) text-(--color-text-3)'
              "
            >
              {{ l }}
            </div>
          </div>
        </div>

        <div class="ob-card mt-3 ml-8 p-4">
          <div class="flex items-baseline justify-between">
            <p class="text-xs font-medium text-(--color-text-3)">Gap to next level</p>
            <p class="text-sm font-semibold">58% ready</p>
          </div>
          <div class="mt-3 flex h-2 overflow-hidden rounded-full">
            <span class="bg-(--match-green)" style="width: 50%" />
            <span class="bg-(--match-yellow)" style="width: 29%" />
            <span class="bg-(--match-red)" style="width: 21%" />
          </div>
          <div class="mt-2.5 flex gap-4 text-xs text-(--color-text-2)">
            <span>12 strong</span><span>7 partial</span><span>5 missing</span>
          </div>
        </div>

        <div class="ob-card mt-3 mr-4 -ml-2 p-4">
          <div class="flex items-center gap-3">
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-(--color-bg-soft) text-[11px] font-semibold text-(--color-text-2) ring-1 ring-(--color-divider) ring-inset">PR</span>
            <div class="min-w-0">
              <p class="truncate text-sm font-semibold">Distributed systems for the next level</p>
              <p class="truncate text-xs text-(--color-text-2)">Mentor course · Senior SDE</p>
            </div>
          </div>
          <div class="mt-3 flex flex-wrap gap-1.5 text-xs font-medium">
            <span class="rounded-full bg-[rgba(197,48,48,0.1)] px-2.5 py-1 text-(--match-red)">System design</span>
            <span class="rounded-full bg-[rgba(197,48,48,0.1)] px-2.5 py-1 text-(--match-red)">Scalability</span>
            <span class="rounded-full bg-[rgba(183,121,31,0.12)] px-2.5 py-1 text-(--match-yellow)">On-call</span>
          </div>
        </div>
      </div>
    </template>

    <h1 class="!m-0 !border-0 !p-0 text-[34px] font-semibold leading-[1.12] tracking-[-0.025em] sm:text-[40px]">
      Get promoted faster, with mentors who've done it
    </h1>
    <p class="mt-4 text-[17px] leading-relaxed text-(--color-text-2)">
      Upload your resume and see exactly what stands between you and the next level.
    </p>
    <div class="mt-9">
      <button type="button" class="ob-primary ob-lg w-full sm:w-auto sm:min-w-[220px]" @click="router.push('/welcome/profile')">
        Get started
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </button>
    </div>
    <p class="mt-4 flex items-center gap-1.5 text-sm text-(--color-text-3)">
      <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" stroke-linecap="round" /></svg>
      Takes about a minute
    </p>
  </OnboardingShell>
</template>
