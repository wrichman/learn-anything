<script setup lang="ts">
import PromotedLogo from '@/components/brand/PromotedLogo.vue';
/**
 * Full-screen split layout for onboarding: a tinted visual panel on the left,
 * the form on the right, a 4-step progress bar and a Back / Continue footer.
 * Slots: left (visual panel), caption (mobile header line), default (form), footer.
 */
withDefaults(
  defineProps<{
    step?: number;
    title?: string;
    subtitle?: string;
    canContinue?: boolean;
    continueLabel?: string;
    hideFooter?: boolean;
    centered?: boolean;
  }>(),
  { canContinue: true, continueLabel: 'Continue' },
);
defineEmits<{ back: []; continue: [] }>();
</script>

<template>
  <div class="ob flex min-h-screen w-full flex-col bg-(--color-bg) text-(--color-text-1) lg:h-screen lg:flex-row">
    <!-- Mobile header strip -->
    <header class="ob-tint shrink-0 border-b border-(--color-divider) px-5 py-4 lg:hidden">
      <RouterLink to="/welcome" class="ob-wordmark" aria-label="Promoted"><PromotedLogo /></RouterLink>
      <div v-if="$slots.caption" class="mt-3"><slot name="caption" /></div>
    </header>

    <!-- Left visual panel -->
    <aside
      class="ob-tint relative hidden w-[45%] shrink-0 flex-col overflow-hidden border-r border-(--color-divider) lg:flex"
    >
      <div class="px-10 pt-8">
        <RouterLink to="/welcome" class="ob-wordmark" aria-label="Promoted"><PromotedLogo /></RouterLink>
      </div>
      <div class="flex min-h-0 flex-1 items-center justify-center px-10 py-10 xl:px-16">
        <slot name="left" />
      </div>
    </aside>

    <!-- Right form panel -->
    <main class="flex min-h-0 min-w-0 flex-1 flex-col">
      <div v-if="step" class="shrink-0 px-5 pt-5 sm:px-8 lg:px-10 lg:pt-6">
        <div class="flex w-full gap-1.5" role="progressbar" aria-valuemin="1" aria-valuemax="4" :aria-valuenow="step">
          <span
            v-for="i in 4"
            :key="i"
            class="h-1 flex-1 rounded-full transition-colors duration-200"
            :class="i <= step ? 'bg-(--color-brand-2)' : 'bg-(--color-divider)'"
          />
        </div>
      </div>
      <div class="min-h-0 flex-1 overflow-y-auto">
        <div
          class="mx-auto flex w-full max-w-[440px] flex-col px-5 py-8 sm:px-0 lg:py-12"
          :class="centered ? 'min-h-full justify-center' : ''"
        >
          <div v-if="title" class="mb-7">
            <h1 class="ob-title">{{ title }}</h1>
            <p v-if="subtitle" class="mt-2 text-[15px] leading-relaxed text-(--color-text-2)">{{ subtitle }}</p>
          </div>
          <slot />
        </div>
      </div>
      <slot name="footer">
        <div v-if="!hideFooter" class="shrink-0 border-t border-(--color-divider) bg-(--color-bg)">
          <div class="mx-auto flex w-full max-w-[440px] items-center justify-between px-5 py-4 sm:px-0">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 text-sm font-medium text-(--color-text-2) transition-colors hover:text-(--color-text-1)"
              @click="$emit('back')"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>
              Back
            </button>
            <button
              type="button"
              class="ob-primary"
              :disabled="!canContinue"
              @click="canContinue && $emit('continue')"
            >
              {{ continueLabel }}
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </button>
          </div>
        </div>
      </slot>
    </main>
  </div>
</template>

<style>
/* Shared onboarding look (from the Magic Patterns design), built on the app's tokens. */
.ob-tint {
  background-color: var(--color-bg-alt);
  background-image:
    radial-gradient(120% 60% at 0% 0%, var(--color-brand-soft), transparent 60%),
    linear-gradient(var(--color-divider) 1px, transparent 1px),
    linear-gradient(90deg, var(--color-divider) 1px, transparent 1px);
  background-size: auto, 24px 24px, 24px 24px;
  background-position: 0 0, -1px -1px, -1px -1px;
}
.ob-tint > * {
  position: relative;
}
.ob-wordmark {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--color-text-1);
  text-decoration: none;
}
.ob-mark {
  display: inline-flex;
  height: 1.25rem;
  width: 1.25rem;
  align-items: center;
  justify-content: center;
  border-radius: 5px;
  background: var(--color-brand-2);
}
.ob-mark svg {
  height: 0.75rem;
  width: 0.75rem;
}
.ob-title {
  margin: 0;
  border: 0;
  padding: 0;
  font-size: 26px;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.02em;
  color: var(--color-text-1);
}
.ob-primary {
  display: inline-flex;
  height: 2.5rem;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  white-space: nowrap;
  border-radius: 0.5rem;
  padding: 0 1rem;
  font-size: 0.875rem;
  font-weight: 500;
  background: var(--color-brand-2);
  color: #fff;
  transition: background-color 150ms ease-out, transform 150ms ease-out;
}
.ob-primary:hover:not(:disabled) {
  background: var(--color-brand-1);
}
.ob-primary:active:not(:disabled) {
  transform: scale(0.98);
}
.ob-primary:disabled {
  cursor: not-allowed;
  background: var(--color-bg-soft);
  color: var(--color-text-3);
  box-shadow: inset 0 0 0 1px var(--color-divider);
}
.ob-primary.ob-lg {
  height: 3rem;
  padding: 0 1.5rem;
  font-size: 15px;
}
.ob-input {
  height: 2.75rem;
  width: 100%;
  border-radius: 0.5rem;
  border: 1px solid var(--color-divider);
  background: var(--color-bg-soft);
  padding: 0 0.75rem 0 2.75rem;
  font-size: 15px;
  color: var(--color-text-1);
  outline: none;
  transition: border-color 150ms ease-out, box-shadow 150ms ease-out;
}
.ob-input::placeholder {
  color: var(--color-text-3);
}
.ob-input:focus {
  border-color: var(--color-brand-2);
  background: var(--color-bg);
  box-shadow: 0 0 0 3px var(--color-brand-soft);
}
.ob-card {
  border-radius: 0.75rem;
  border: 1px solid var(--color-divider);
  background: var(--color-bg);
  box-shadow: 0 1px 2px rgba(0 0 0 / 0.04), 0 16px 40px -20px rgba(60 60 67 / 0.3);
}
.ob-chip {
  display: inline-flex;
  height: 2.5rem;
  align-items: center;
  gap: 0.375rem;
  white-space: nowrap;
  border-radius: 9999px;
  border: 1px solid var(--color-divider);
  background: var(--color-bg);
  padding: 0 1rem;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-text-1);
  transition: background-color 150ms, border-color 150ms, color 150ms;
}
.ob-chip:hover {
  border-color: var(--color-border);
}
.ob-chip[aria-pressed='true'] {
  border-color: var(--color-brand-2);
  background: var(--color-brand-soft);
  color: var(--color-brand-2);
}
.ob-label {
  margin-bottom: 0.5rem;
  display: block;
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-text-1);
}
@keyframes ob-shimmer {
  from { background-position: -400px 0; }
  to { background-position: 400px 0; }
}
.ob-shimmer::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, rgba(255 255 255 / 0.6), transparent);
  background-size: 400px 100%;
  animation: ob-shimmer 1.2s linear infinite;
}
@keyframes ob-pop {
  from { opacity: 0; transform: translateY(8px) scale(0.96); }
  to { opacity: 1; transform: none; }
}
.ob-pop {
  animation: ob-pop 280ms cubic-bezier(0.23, 1, 0.32, 1) both;
}
@media (prefers-reduced-motion: reduce) {
  .ob-pop, .ob-shimmer::after { animation: none; }
}
</style>
