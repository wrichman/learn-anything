<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from '@/composables/useI18n';
import { matchMentorLessons, type GapSkill, type GapTarget } from '@/composables/useMentorMatch';
import MentorLessonCard from './MentorLessonCard.vue';

/** Mentor lessons for one gap. Renders nothing when no lesson covers the skill. */
const props = defineProps<{ skill: GapSkill; target: GapTarget }>();

const { t } = useI18n();

const matches = computed(() => matchMentorLessons([props.skill], props.target)[0]?.matches ?? []);
</script>

<template>
  <div v-if="matches.length > 0">
    <p class="text-xs font-semibold text-text-2">{{ t('mentors.learnFrom') }}</p>
    <ul class="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <li v-for="m in matches" :key="`${m.mentor.id}/${m.lesson.id}`">
        <MentorLessonCard :match="m" />
      </li>
    </ul>
  </div>
</template>
