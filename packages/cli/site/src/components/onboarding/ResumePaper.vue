<script setup lang="ts">
import { computed } from 'vue';
import CheckBadge from './CheckBadge.vue';

/** The learner's own resume text, drawn as a paper page: name, contact line, section rules, bullets. */
const props = defineProps<{ text: string; loading?: boolean; checked?: boolean }>();

type Line = { kind: 'name' | 'contact' | 'section' | 'bullet' | 'text'; text: string };

const SECTION = /^(summary|profile|experience|work experience|employment|education|skills|projects|certifications|awards|publications|languages|technical skills)\s*:?$/i;

const lines = computed<Line[]>(() => {
  const raw = props.text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const out: Line[] = [];
  raw.forEach((l, i) => {
    if (i === 0) out.push({ kind: 'name', text: l });
    else if (i === 1 && /[@·|]|linkedin|\d{3}/i.test(l)) out.push({ kind: 'contact', text: l });
    else if (SECTION.test(l) || (l.length < 30 && l === l.toUpperCase() && /[A-Z]{3}/.test(l)))
      out.push({ kind: 'section', text: l.replace(/:$/, '') });
    else if (/^[•\-*–·]\s*/.test(l)) out.push({ kind: 'bullet', text: l.replace(/^[•\-*–·]\s*/, '') });
    else out.push({ kind: 'text', text: l });
  });
  return out.slice(0, 34);
});
</script>

<template>
  <div class="relative">
    <div
      class="relative max-h-[560px] overflow-hidden rounded-[6px] bg-white px-7 pt-7 pb-8 text-[#2b2b30] shadow-[0_1px_2px_rgba(0,0,0,0.05),0_24px_48px_-20px_rgba(60,60,67,0.35)]"
      :class="loading ? 'ob-shimmer' : ''"
      style="font-family: Georgia, 'Times New Roman', serif"
    >
      <div :class="loading ? 'opacity-40 blur-[0.4px]' : ''">
        <template v-for="(l, i) in lines" :key="i">
          <h3 v-if="l.kind === 'name'" class="!m-0 !border-0 !p-0 text-[22px] font-semibold leading-none tracking-[-0.01em] text-[#2b2b30]">
            {{ l.text }}
          </h3>
          <p v-else-if="l.kind === 'contact'" class="mt-1.5 font-sans text-[10px] text-[#67676c]">{{ l.text }}</p>
          <p
            v-else-if="l.kind === 'section'"
            class="mt-4 mb-1.5 border-b border-[#dcdcdf] pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#55555c]"
          >
            {{ l.text }}
          </p>
          <p v-else-if="l.kind === 'bullet'" class="flex gap-1.5 text-[10px] leading-[1.45] text-[#45454c]">
            <span class="mt-[6px] h-[3px] w-[3px] shrink-0 rounded-full bg-[#8a8a90]" />
            <span>{{ l.text }}</span>
          </p>
          <p v-else class="mt-1.5 text-[10.5px] font-semibold leading-[1.45]">{{ l.text }}</p>
        </template>
      </div>
      <div class="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white to-transparent" />
      <div v-if="loading" class="absolute inset-x-0 bottom-0 flex justify-center pb-5">
        <span class="rounded-full bg-white/95 px-3.5 py-1.5 font-sans text-[13px] font-medium text-[#67676c] shadow-sm ring-1 ring-[#e2e2e3]">
          Reading your resume…
        </span>
      </div>
    </div>
    <CheckBadge v-if="checked" :size="44" class="ob-pop absolute -top-4 -right-4 ring-[5px] ring-(--color-bg-alt)" />
  </div>
</template>
