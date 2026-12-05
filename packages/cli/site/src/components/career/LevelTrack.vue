<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import CompCard from './CompCard.vue';
import { useI18n } from '@/composables/useI18n';
import type { CareerCompany, CareerLevel, TrackColor } from '@/composables/useCareerLevels';

const props = withDefaults(
  defineProps<{
    company: CareerCompany;
    currency: string;
    defaultLocation?: string;
    /** Pixels per span unit. */
    unit?: number;
    /** Sidebar mode: smaller text, tighter blocks. */
    compact?: boolean;
  }>(),
  { unit: 70, compact: false, defaultLocation: '' },
);

const { t } = useI18n();

const emit = defineEmits<{ 'level-click': [level: CareerLevel, index: number] }>();

const HUES: Record<TrackColor, [number, number]> = {
  orange: [30, 90],
  green: [95, 45],
  blue: [205, 80],
  purple: [265, 60],
  red: [5, 75],
  gray: [220, 8],
};

const hue = computed(() => HUES[props.company.color ?? 'gray'] ?? HUES.gray);

/** Deeper tint for higher levels, mixed into the page background so it works in dark mode too. */
function blockStyle(level: CareerLevel, index: number) {
  const n = props.company.levels.length;
  const strength = 18 + Math.round((index / Math.max(n - 1, 1)) * 30);
  const [h, s] = hue.value;
  const minHeight = props.compact ? 28 : 40;
  return {
    height: `${Math.max(minHeight, (level.span ?? 1) * props.unit)}px`,
    background: `color-mix(in srgb, hsl(${h} ${s}% 55%) ${strength}%, var(--color-bg))`,
  };
}

/* ------------------------------------------------------------------ */
/*  Hover card: teleported + fixed so it escapes sidebar overflow      */
/* ------------------------------------------------------------------ */

const active = ref<number | null>(null);
const pinned = ref(false);
const cardPos = ref({ top: 0, left: 0 });
const cardEl = ref<HTMLElement | null>(null);
let hideTimer: ReturnType<typeof setTimeout> | null = null;

async function show(index: number, target: HTMLElement) {
  if (hideTimer) clearTimeout(hideTimer);
  active.value = index;
  await nextTick();
  const rect = target.getBoundingClientRect();
  const card = cardEl.value?.getBoundingClientRect();
  const cw = card?.width ?? 288;
  const ch = card?.height ?? 220;
  const gap = 10;
  let left = rect.right + gap;
  if (left + cw > window.innerWidth - 8) left = rect.left - cw - gap;
  if (left < 8)
    left = Math.min(Math.max(8, rect.left + rect.width / 2 - cw / 2), window.innerWidth - cw - 8);
  let top = rect.top + rect.height / 2 - ch / 2;
  top = Math.min(Math.max(8, top), window.innerHeight - ch - 8);
  cardPos.value = { top, left };
}

function cancelHide() {
  if (hideTimer) clearTimeout(hideTimer);
}

function scheduleHide() {
  if (pinned.value) return;
  hideTimer = setTimeout(() => (active.value = null), 80);
}

function onClick(level: CareerLevel, index: number, target: HTMLElement) {
  emit('level-click', level, index);
  if (pinned.value && active.value === index) {
    pinned.value = false;
    active.value = null;
    return;
  }
  pinned.value = true;
  void show(index, target);
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    pinned.value = false;
    active.value = null;
  }
}

function onDocClick(e: MouseEvent) {
  if (!pinned.value) return;
  const t = e.target as Node;
  if (cardEl.value?.contains(t)) return;
  if ((t as HTMLElement).closest?.('[data-level-block]')) return;
  pinned.value = false;
  active.value = null;
}

document.addEventListener('keydown', onKey);
document.addEventListener('click', onDocClick);
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey);
  document.removeEventListener('click', onDocClick);
  if (hideTimer) clearTimeout(hideTimer);
});

const activeLevel = computed(() =>
  active.value === null ? null : (props.company.levels[active.value] ?? null),
);
</script>

<template>
  <div class="flex flex-col" :class="compact ? 'gap-0.5' : 'gap-1'">
    <button
      v-for="(level, i) in company.levels"
      :key="`${level.code}-${i}`"
      data-level-block
      type="button"
      class="flex w-full flex-col items-center justify-center rounded-lg text-center transition-[filter,box-shadow] duration-150 cursor-pointer hover:brightness-95 focus-visible:outline-2 focus-visible:outline-brand-2 dark:hover:brightness-125"
      :class="[compact ? 'px-2' : 'px-3', active === i && pinned ? 'ring-2 ring-brand-2' : '']"
      :style="blockStyle(level, i)"
      :aria-label="`${company.name} ${level.code}${level.title ? `, ${level.title}` : ''}`"
      @mouseenter="show(i, $event.currentTarget as HTMLElement)"
      @mouseleave="scheduleHide"
      @focus="show(i, $event.currentTarget as HTMLElement)"
      @blur="scheduleHide"
      @click="onClick(level, i, $event.currentTarget as HTMLElement)"
    >
      <template v-if="level.title">
        <span
          class="text-text-1 leading-tight"
          :class="compact ? 'text-xs font-medium' : 'text-base'"
        >
          {{ level.title }}
        </span>
        <span class="text-text-2 leading-tight" :class="compact ? 'text-[11px]' : 'text-xs mt-0.5'">
          {{ level.code }}
        </span>
      </template>
      <span v-else class="text-text-1" :class="compact ? 'text-xs font-medium' : 'text-base'">
        {{ level.code }}
      </span>
      <span
        v-if="company.courseTopic && level.courseDomain"
        class="mt-0.5 inline-flex items-center gap-1 text-brand-1"
        :class="compact ? 'text-[10px]' : 'text-[11px]'"
      >
        <span class="h-1.5 w-1.5 rounded-full bg-brand-2" aria-hidden="true" />
        {{ compact ? '' : t('career.lessons') }}
      </span>
    </button>

    <Teleport to="body">
      <div
        v-if="activeLevel"
        ref="cardEl"
        class="fixed z-50"
        :style="{ top: `${cardPos.top}px`, left: `${cardPos.left}px` }"
        @mouseenter="cancelHide"
        @mouseleave="scheduleHide"
      >
        <CompCard
          :company="company"
          :level="activeLevel"
          :currency="currency"
          :default-location="defaultLocation"
        />
      </div>
    </Teleport>
  </div>
</template>
