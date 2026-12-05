<script setup lang="ts">
import CompanyLogo from './CompanyLogo.vue';
import { computed } from 'vue';
import { useI18n } from '@/composables/useI18n';
import {
  compTotal,
  formatMoney,
  type CareerCompany,
  type CareerLevel,
} from '@/composables/useCareerLevels';

const props = defineProps<{
  company: CareerCompany;
  level: CareerLevel;
  currency: string;
  defaultLocation?: string;
}>();

const { t } = useI18n();

const comp = computed(() => props.level.comp ?? null);
const total = computed(() => compTotal(comp.value));
const location = computed(() => comp.value?.location || props.defaultLocation || '');

const parts = computed(() => {
  const c = comp.value;
  if (!c) return [];
  return [
    { key: 'salary', label: t('career.salary'), value: c.salary, color: 'var(--career-salary)' },
    { key: 'stock', label: t('career.stock'), value: c.stock, color: 'var(--career-stock)' },
    { key: 'bonus', label: t('career.bonus'), value: c.bonus, color: 'var(--career-bonus)' },
  ].filter((p): p is typeof p & { value: number } => typeof p.value === 'number' && p.value > 0);
});

const partsSum = computed(() => parts.value.reduce((a, p) => a + p.value, 0));
</script>

<template>
  <div
    class="w-72 rounded-xl border border-(--color-divider) bg-(--color-bg-elv) p-4 shadow-lg text-left"
  >
    <p class="flex items-center gap-1.5 text-xs text-text-3">
      <CompanyLogo :company="company" size="xs" />
      {{ company.name }}
    </p>
    <p class="text-base font-semibold text-text-1 leading-snug">
      {{ level.code
      }}<span v-if="level.title" class="font-normal text-text-2"> · {{ level.title }}</span>
    </p>

    <template v-if="total !== null">
      <p class="mt-3 text-xs text-text-3">{{ t('career.totalComp') }}</p>
      <p class="text-2xl font-semibold tabular-nums text-text-1">
        {{ formatMoney(total, currency) }}
      </p>

      <div
        v-if="parts.length > 0"
        class="mt-3 flex h-2.5 overflow-hidden rounded-full bg-(--color-divider)"
        aria-hidden="true"
      >
        <span
          v-for="p in parts"
          :key="p.key"
          class="h-full"
          :style="{ width: `${(p.value / partsSum) * 100}%`, background: p.color }"
        />
      </div>

      <dl v-if="parts.length > 0" class="mt-3 space-y-1.5 rounded-lg bg-(--color-bg-soft) p-3">
        <div v-for="p in parts" :key="p.key" class="flex items-center justify-between text-sm">
          <dt class="flex items-center gap-2 text-text-2">
            <span class="h-2 w-2 rounded-full" :style="{ background: p.color }" />
            {{ p.label }}
          </dt>
          <dd class="font-semibold tabular-nums text-text-1">
            {{ formatMoney(p.value, currency) }}
          </dd>
        </div>
      </dl>
    </template>

    <p v-else class="mt-3 text-sm text-text-2">
      {{ t('career.noComp') }}
    </p>

    <p v-if="location" class="mt-3 text-xs text-text-3">{{ location }}</p>
    <p v-if="comp?.note" class="mt-1 text-xs leading-snug text-text-3">{{ comp.note }}</p>
    <p
      v-if="company.courseTopic && level.courseDomain"
      class="mt-3 border-t border-(--color-divider) pt-3 text-xs text-brand-1"
    >
      {{ t('career.clickForLessons') }}
    </p>
  </div>
</template>
