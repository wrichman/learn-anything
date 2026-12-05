<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from '@/composables/useI18n';
import {
  readStoredGaps,
  resolveGaps,
  useMentorMatch,
  type GapListLike,
  type PageQuery,
} from '@/composables/useMentorMatch';
import MatchBadge from '@/components/match/MatchBadge.vue';
import MentorLessonCard from '@/components/mentors/MentorLessonCard.vue';
import demoGaps from '@/data/mentor-demo-gaps.json';

/**
 * Step 3 of the core loop: each red or yellow gap, with the mentor lessons that
 * cover it. Gaps come from /mentors?skills=a,b (the Target and gaps page's
 * button), else the saved gap list, else a demo list.
 */
const { t } = useI18n();
const route = useRoute();

const resolved = computed(() => {
  const q = route.query;
  const one = (v: unknown) => (typeof v === 'string' ? v : undefined);
  const query: PageQuery = {
    skills: one(q.skills),
    company: one(q.company),
    field: one(q.field),
    level: one(q.level),
  };
  const stored = typeof localStorage !== 'undefined' ? readStoredGaps() : null;
  return resolveGaps(query, stored, demoGaps as GapListLike);
});

const gapList = computed(() => resolved.value.list);
const skills = computed(() => gapList.value.skills);
const target = computed(() => gapList.value.target);
const { matches } = useMentorMatch(skills, target);

const targetLabel = computed(() => target.value.title || target.value.level || '');
</script>

<template>
  <div class="mx-auto max-w-5xl px-4 py-8 sm:px-6">
    <h1 class="!m-0 !border-0 !p-0 text-2xl font-bold text-text-1">
      {{ t('mentors.title').replace('{level}', targetLabel) }}
    </h1>
    <p class="mt-2 max-w-2xl text-sm text-text-2">{{ t('mentors.subtitle') }}</p>
    <p class="mt-3 text-sm font-medium text-text-1">
      <template v-if="gapList.current?.level && target.level">
        {{ t('mentors.from') }} {{ gapList.current.level }} {{ t('mentors.to') }}
        {{ target.level }} ·
      </template>
      {{ t('mentors.gaps').replace('{n}', String(matches.length)) }}
    </p>
    <p v-if="resolved.source === 'demo'" class="mt-2 text-xs text-text-3">
      {{ t('mentors.demoNote') }}
    </p>

    <RouterLink
      :to="{ name: 'smtp-courses' }"
      class="mt-5 inline-flex rounded-lg border border-(--color-divider) px-4 py-2 text-sm font-medium text-text-1 hover:bg-(--color-bg-soft)"
    >
      {{ t('mentors.smtpCourses') }} →
    </RouterLink>

    <section v-for="g in matches" :key="g.skill.slug" class="mt-8">
      <div class="flex items-center gap-2">
        <MatchBadge :rating="g.skill.rating" size="sm" />
        <h2 class="!m-0 !border-0 !p-0 text-base font-semibold text-text-1">
          {{ g.skill.name }}
        </h2>
        <span v-if="g.skill.category" class="text-xs text-text-3">{{ g.skill.category }}</span>
      </div>
      <ul v-if="g.matches.length" class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="m in g.matches" :key="`${m.mentor.id}/${m.lesson.id}`">
          <MentorLessonCard :match="m" />
        </li>
      </ul>
      <p v-else class="mt-2 text-sm text-text-3">{{ t('mentors.noMatch') }}</p>
    </section>
  </div>
</template>
