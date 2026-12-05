<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import CompanyLogo from './CompanyLogo.vue';
import type { SelectOption } from './selectOption';

/**
 * A clean select with a logo per option: trigger button + listbox menu,
 * with arrow-key, Home/End, Enter and Escape support.
 */

const props = withDefaults(
  defineProps<{
    options: SelectOption[];
    /** Accessible name for the button and menu. */
    label: string;
    id?: string;
    size?: 'sm' | 'md';
  }>(),
  { size: 'md', id: undefined },
);
const model = defineModel<string>({ required: true });

const open = ref(false);
const active = ref(0);
const root = ref<HTMLElement | null>(null);
const list = ref<HTMLElement | null>(null);
const uid = `cs-${Math.random().toString(36).slice(2, 8)}`;

const selected = computed(() => props.options.find((o) => o.value === model.value) ?? null);

async function show() {
  open.value = true;
  active.value = Math.max(
    0,
    props.options.findIndex((o) => o.value === model.value),
  );
  await nextTick();
  list.value?.focus();
}
function hide(refocus = true) {
  open.value = false;
  if (refocus) root.value?.querySelector<HTMLElement>('button')?.focus();
}
function choose(i: number) {
  const o = props.options[i];
  if (o) model.value = o.value;
  hide();
}

function onKey(e: KeyboardEvent) {
  const n = props.options.length;
  if (e.key === 'ArrowDown') active.value = (active.value + 1) % n;
  else if (e.key === 'ArrowUp') active.value = (active.value - 1 + n) % n;
  else if (e.key === 'Home') active.value = 0;
  else if (e.key === 'End') active.value = n - 1;
  else if (e.key === 'Enter' || e.key === ' ') choose(active.value);
  else if (e.key === 'Escape' || e.key === 'Tab') return hide(e.key === 'Escape');
  else return;
  e.preventDefault();
}

function onOutside(e: MouseEvent) {
  if (open.value && root.value && !root.value.contains(e.target as Node)) hide(false);
}
watch(open, (o) =>
  o
    ? document.addEventListener('mousedown', onOutside)
    : document.removeEventListener('mousedown', onOutside),
);
onBeforeUnmount(() => document.removeEventListener('mousedown', onOutside));
</script>

<template>
  <div ref="root" class="relative">
    <button
      :id="id"
      type="button"
      class="flex w-full items-center gap-2.5 rounded-lg border bg-(--color-bg) text-left text-text-1 shadow-xs transition-[border-color,box-shadow] cursor-pointer"
      :class="[
        size === 'sm' ? 'px-2.5 py-1.5 text-sm' : 'px-3.5 py-2.5 text-sm',
        open
          ? 'border-brand-2 ring-4 ring-(--color-brand-soft)'
          : 'border-(--color-divider) hover:border-(--color-border)',
      ]"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-label="label"
      @click="open ? hide() : show()"
      @keydown.down.prevent="show"
      @keydown.up.prevent="show"
    >
      <CompanyLogo
        v-if="selected"
        :company="selected.company"
        :name="selected.label"
        :size="size === 'sm' ? 'xs' : 'sm'"
      />
      <span class="min-w-0 flex-1 truncate font-medium">{{ selected?.label ?? '' }}</span>
      <svg
        class="h-4 w-4 shrink-0 text-text-3"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
      >
        <path d="M7 15l5 5 5-5M7 9l5-5 5 5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>

    <Transition
      enter-active-class="transition duration-100 ease-out"
      enter-from-class="opacity-0 -translate-y-1"
      leave-active-class="transition duration-75 ease-in"
      leave-to-class="opacity-0"
    >
      <ul
        v-if="open"
        ref="list"
        tabindex="-1"
        role="listbox"
        :aria-label="label"
        :aria-activedescendant="`${uid}-${active}`"
        class="absolute left-0 right-0 z-30 mt-1.5 max-h-72 overflow-y-auto rounded-lg border border-(--color-divider) bg-(--color-bg-elv) p-1 shadow-lg outline-none"
        @keydown="onKey"
      >
        <li
          v-for="(o, i) in options"
          :id="`${uid}-${i}`"
          :key="o.value"
          role="option"
          :aria-selected="o.value === model"
          class="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-sm"
          :class="i === active ? 'bg-(--color-bg-soft)' : ''"
          @mouseenter="active = i"
          @click="choose(i)"
        >
          <CompanyLogo :company="o.company" :name="o.label" size="sm" />
          <span class="min-w-0 flex-1">
            <span class="block truncate font-medium text-text-1">{{ o.label }}</span>
            <span v-if="o.hint" class="block truncate text-xs text-text-3">{{ o.hint }}</span>
          </span>
          <svg
            v-if="o.value === model"
            class="h-4 w-4 shrink-0 text-brand-2"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            aria-hidden="true"
          >
            <path d="M5 12.5l4.5 4.5L19 7.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </li>
      </ul>
    </Transition>
  </div>
</template>
