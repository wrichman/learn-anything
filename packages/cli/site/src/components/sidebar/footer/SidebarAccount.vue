<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from '@/composables/useI18n';
import { AVATAR_ACCEPT, useProfile } from '@/composables/useProfile';
import { liveConnected } from '@/composables/useSSE';
import UIcon from '@/components/icons/UIcon.vue';

/**
 * Account card at the foot of the sidebar (Untitled UI pattern): photo with
 * a live dot, name and email. It opens a menu with profile editing, dark mode
 * and language. Everything stays in .learn/profile/ on this computer.
 */
const { t, isDark, toggleDarkMode, toggleLocale } = useI18n();
const { files, name, email, error, refresh, saveAccount, uploadFile, remove } = useProfile();
onMounted(refresh);

const avatarFile = computed(() => files.value.find((f) => f.kind === 'avatar') ?? null);
const avatarSrc = computed(() =>
  avatarFile.value
    ? `/api/profile/file?kind=avatar&v=${encodeURIComponent(avatarFile.value.updated)}`
    : '',
);
const initials = computed(() =>
  (name.value ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join(''),
);
const hasAccount = computed(() => !!name.value || !!email.value);

/* --- Menu --- */
const open = ref(false);
const editing = ref(false);
const root = ref<HTMLElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);
const nameInput = ref<HTMLInputElement | null>(null);

function close(refocus = true) {
  open.value = false;
  editing.value = false;
  if (refocus) trigger.value?.focus();
}
async function startEdit() {
  draft.value = { name: name.value ?? '', email: email.value ?? '' };
  editing.value = true;
  await nextTick();
  nameInput.value?.focus();
}
function toggle() {
  if (open.value) return close();
  open.value = true;
  if (!hasAccount.value) void startEdit();
}

function onOutside(e: MouseEvent) {
  if (root.value && !root.value.contains(e.target as Node)) close(false);
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') close();
}
watch(open, (o) => {
  if (o) {
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
  } else {
    document.removeEventListener('mousedown', onOutside);
    document.removeEventListener('keydown', onKey);
  }
});
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onOutside);
  document.removeEventListener('keydown', onKey);
});

/* --- Edit --- */
const draft = ref({ name: '', email: '' });
const saving = ref(false);
async function save() {
  saving.value = true;
  const ok = await saveAccount({ name: draft.value.name, email: draft.value.email });
  saving.value = false;
  if (ok) editing.value = false;
}
const photoInput = ref<HTMLInputElement | null>(null);
function pickPhoto(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (file) void uploadFile('avatar', file);
  (e.target as HTMLInputElement).value = '';
}
</script>

<template>
  <div ref="root" class="relative">
    <!-- Menu -->
    <Transition
      enter-active-class="transition duration-150 ease-out motion-reduce:transition-none"
      enter-from-class="opacity-0 translate-y-1 scale-[0.98]"
      leave-active-class="transition duration-100 ease-in motion-reduce:transition-none"
      leave-to-class="opacity-0"
    >
      <div
        v-if="open"
        class="absolute bottom-full left-0 right-0 z-50 mb-2 origin-bottom rounded-xl border border-(--color-divider) bg-(--color-bg) p-1.5 shadow-[0_12px_16px_-4px_rgb(10_13_18/0.08),0_4px_6px_-2px_rgb(10_13_18/0.03)]"
        role="menu"
        :aria-label="t('account.menu')"
      >
        <!-- Edit profile -->
        <form v-if="editing" class="space-y-3 p-2" @submit.prevent="save">
          <div class="flex items-center gap-3">
            <span
              class="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-(--color-bg-soft) ring-1 ring-(--color-divider) text-base font-semibold text-text-2"
            >
              <img v-if="avatarSrc" :src="avatarSrc" alt="" class="h-full w-full object-cover" />
              <UIcon v-else-if="!initials" name="match" :size="20" />
              <template v-else>{{ initials }}</template>
            </span>
            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                class="rounded-lg border border-(--color-border) bg-(--color-bg) px-3 py-1.5 text-sm font-semibold text-(--color-nav-fg) shadow-xs hover:bg-(--color-bg-soft) cursor-pointer"
                @click="photoInput?.click()"
              >
                {{ avatarSrc ? t('account.changePhoto') : t('account.uploadPhoto') }}
              </button>
              <button
                v-if="avatarSrc"
                type="button"
                class="rounded-lg px-2 py-1.5 text-sm font-semibold text-text-2 hover:text-text-1 cursor-pointer"
                @click="remove('avatar')"
              >
                {{ t('account.removePhoto') }}
              </button>
            </div>
            <input
              ref="photoInput"
              type="file"
              class="hidden"
              :accept="AVATAR_ACCEPT"
              @change="pickPhoto"
            />
          </div>
          <label class="block">
            <span class="mb-1.5 block text-sm font-medium text-(--color-nav-fg)">{{
              t('account.name')
            }}</span>
            <input
              ref="nameInput"
              v-model="draft.name"
              type="text"
              autocomplete="name"
              class="w-full rounded-lg border border-(--color-border) bg-(--color-bg) px-3 py-2 text-sm text-text-1 shadow-xs outline-none placeholder:text-text-3 focus:border-brand-3 focus:ring-4 focus:ring-(--color-brand-soft)"
            />
          </label>
          <label class="block">
            <span class="mb-1.5 block text-sm font-medium text-(--color-nav-fg)">{{
              t('account.email')
            }}</span>
            <input
              v-model="draft.email"
              type="email"
              autocomplete="email"
              class="w-full rounded-lg border border-(--color-border) bg-(--color-bg) px-3 py-2 text-sm text-text-1 shadow-xs outline-none placeholder:text-text-3 focus:border-brand-3 focus:ring-4 focus:ring-(--color-brand-soft)"
            />
          </label>
          <p class="text-xs text-text-3">{{ t('account.private') }}</p>
          <p v-if="error" class="text-xs text-(--match-red)" role="alert">{{ error }}</p>
          <div class="flex justify-end gap-2">
            <button
              type="button"
              class="rounded-lg px-3 py-2 text-sm font-semibold text-text-2 hover:text-text-1 cursor-pointer"
              @click="hasAccount ? (editing = false) : close()"
            >
              {{ t('account.cancel') }}
            </button>
            <button
              type="submit"
              :disabled="saving"
              class="rounded-lg bg-brand-2 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-brand-1 disabled:opacity-60 cursor-pointer"
            >
              {{ t('account.save') }}
            </button>
          </div>
        </form>

        <!-- Menu items -->
        <template v-else>
          <button
            type="button"
            role="menuitem"
            class="flex h-10 w-full items-center gap-3 rounded-md px-2.5 text-sm font-semibold text-(--color-nav-fg) hover:bg-(--color-nav-active) cursor-pointer"
            @click="startEdit"
          >
            <UIcon name="match" :size="16" class="text-(--color-nav-icon)" />
            {{ t('account.edit') }}
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            :aria-checked="isDark"
            class="flex h-10 w-full items-center gap-3 rounded-md px-2.5 text-sm font-semibold text-(--color-nav-fg) hover:bg-(--color-nav-active) cursor-pointer"
            @click="toggleDarkMode"
          >
            <UIcon :name="isDark ? 'moon' : 'sun'" :size="16" class="text-(--color-nav-icon)" />
            <span class="flex-1 text-left">{{ t('account.darkMode') }}</span>
            <!-- Untitled UI toggle, sm -->
            <span
              class="relative h-4 w-7 rounded-full transition-colors duration-150"
              :class="isDark ? 'bg-brand-2' : 'bg-(--color-divider)'"
              aria-hidden="true"
            >
              <span
                class="absolute top-0.5 left-0.5 h-3 w-3 rounded-full bg-white shadow-sm transition-transform duration-150"
                :class="isDark ? 'translate-x-3' : ''"
              />
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            class="flex h-10 w-full items-center gap-3 rounded-md px-2.5 text-sm font-semibold text-(--color-nav-fg) hover:bg-(--color-nav-active) cursor-pointer"
            @click="toggleLocale"
          >
            <UIcon name="globe" :size="16" class="text-(--color-nav-icon)" />
            <span class="flex-1 text-left">{{ t('account.language') }}</span>
            <span class="text-xs font-medium text-text-3">{{ t('lang.current') }}</span>
          </button>
        </template>
      </div>
    </Transition>

    <!-- Card -->
    <button
      ref="trigger"
      type="button"
      class="flex w-full items-center gap-3 rounded-xl border border-(--color-divider) p-3 text-left transition-colors hover:bg-(--color-nav-active) cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-3"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-label="t('account.menu')"
      @click="toggle"
    >
      <span class="relative shrink-0">
        <span
          class="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-(--color-bg-soft) text-sm font-semibold text-text-2 ring-1 ring-(--color-divider)"
        >
          <img v-if="avatarSrc" :src="avatarSrc" alt="" class="h-full w-full object-cover" />
          <UIcon v-else-if="!initials" name="match" :size="20" />
          <template v-else>{{ initials }}</template>
        </span>
        <span
          class="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full ring-[1.5px] ring-(--color-bg)"
          :class="liveConnected ? 'bg-[#17b26a]' : 'bg-(--color-border)'"
          :title="liveConnected ? t('account.live') : t('account.offline')"
        />
      </span>
      <span class="min-w-0 flex-1">
        <span class="block truncate text-sm font-semibold text-text-1">
          {{ name || t('account.setup') }}
        </span>
        <span class="block truncate text-sm text-text-2">
          {{ email || t('account.setupHint') }}
        </span>
      </span>
      <UIcon name="selector" :size="16" class="self-start text-(--color-nav-icon)" />
    </button>
    <span class="sr-only" aria-live="polite">{{
      liveConnected ? t('account.live') : t('account.offline')
    }}</span>
  </div>
</template>
