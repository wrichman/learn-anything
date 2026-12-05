<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { smtpCourses } from '@/data/smtpCourses';

const route = useRoute();
const course = computed(() => smtpCourses.find((item) => item.id === route.params.courseId));
const exercise = computed(() => course.value?.exercises.find((item) => item.id === route.params.exerciseId));
const next = computed(() => {
  if (!course.value || !exercise.value) return undefined;
  return course.value.exercises[course.value.exercises.indexOf(exercise.value) + 1];
});

const answer = ref('');
const result = ref<'correct' | 'incorrect'>();
const hintOpen = ref(false);
const solutionOpen = ref(false);
const completed = ref(new Set<string>());

function exerciseLink(courseId: string, exerciseId: string) {
  return { name: 'smtp-courses', params: { courseId, exerciseId } };
}

function exerciseKey(courseId: string, exerciseId: string) {
  return `${courseId}/${exerciseId}`;
}

watch(exercise, () => {
  answer.value = '';
  result.value = undefined;
  hintOpen.value = false;
  solutionOpen.value = false;
});

function checkAnswer() {
  if (!course.value || !exercise.value || !answer.value.trim()) return;
  const tokens = (code: string) => code.match(/[A-Za-z_][A-Za-z_0-9]*|[^\s]/g)?.join(' ');
  const correct = tokens(answer.value.trim().replace(/;$/, '')) === tokens(exercise.value.answer);
  result.value = correct ? 'correct' : 'incorrect';
  if (correct) completed.value.add(exerciseKey(course.value.id, exercise.value.id));
}
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-8 sm:px-6">
    <RouterLink :to="{ name: 'mentors' }" class="text-sm font-medium text-text-2">← Mentor lessons</RouterLink>
    <header class="mt-6">
      <h1 class="text-3xl font-bold text-text-1">Go SMTP courses</h1>
      <p class="mt-2 text-text-2">Complete the missing piece of Go code in each exercise. Answers are checked in the browser.</p>
    </header>

    <div class="mt-7 grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <nav class="space-y-4" aria-label="Course exercises">
        <section v-for="item in smtpCourses" :key="item.id" class="rounded-xl border border-(--color-divider) p-4">
          <h2 class="text-sm font-semibold text-text-1">{{ item.title }}</h2>
          <ol class="mt-3 space-y-2 text-sm">
            <li v-for="entry in item.exercises" :key="entry.id">
              <RouterLink
                :to="exerciseLink(item.id, entry.id)"
                class="block rounded-md px-2 py-1.5 text-text-2 hover:bg-(--color-bg-soft)"
                exact-active-class="!bg-(--color-bg-soft) !font-semibold !text-text-1"
              >
                {{ entry.title }}<span v-if="completed.has(exerciseKey(item.id, entry.id))"> · Done</span>
              </RouterLink>
            </li>
          </ol>
        </section>
      </nav>

      <section v-if="course && exercise" class="min-w-0 rounded-xl border border-(--color-divider) p-5 sm:p-6">
        <p class="text-sm text-text-3">{{ course.title }}</p>
        <h2 class="mt-2 text-2xl font-semibold text-text-1">{{ exercise.title }}</h2>
        <p class="mt-3 text-text-2">{{ exercise.prompt }}</p>

        <form class="mt-5" @submit.prevent="checkAnswer">
          <label for="smtp-answer" class="mb-2 block text-sm font-medium text-text-1">Missing Go code</label>
          <div class="overflow-x-auto rounded-lg bg-(--color-bg-soft) p-4 text-sm text-text-1">
            <pre class="!m-0 !whitespace-pre !bg-transparent !p-0"><code>{{ exercise.before }}<input
              id="smtp-answer"
              v-model="answer"
              class="inline-block w-[20ch] min-w-[12ch] rounded border border-(--color-divider) bg-(--color-bg) px-2 py-1 font-mono text-text-1 focus-visible:outline focus-visible:outline-2"
              placeholder="Fill in here"
              autocomplete="off"
              autocapitalize="off"
              :spellcheck="false"
              @input="result = undefined"
            />{{ exercise.after }}</code></pre>
          </div>
          <div class="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              :disabled="!answer.trim()"
              class="rounded-lg bg-neutral-950 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-neutral-950"
            >Check answer</button>
            <button type="button" class="text-sm text-text-2 underline" :aria-expanded="hintOpen" @click="hintOpen = !hintOpen">Hint</button>
            <button
              v-if="result === 'incorrect'"
              type="button"
              class="text-sm text-text-2 underline"
              @click="solutionOpen = true"
            >Show solution</button>
          </div>
        </form>

        <p v-if="hintOpen" class="mt-4 rounded-md bg-(--color-bg-soft) p-3 text-sm text-text-2">{{ exercise.hint }}</p>
        <div class="mt-4 space-y-2 text-sm text-text-2" role="status">
          <p v-if="result === 'incorrect'">That doesn’t match the missing code. Check the hint and try again.</p>
          <template v-if="result === 'correct' || solutionOpen">
            <p class="font-semibold text-text-1">{{ result === 'correct' ? 'Correct' : 'Solution' }}</p>
            <code v-if="solutionOpen && result !== 'correct'">{{ exercise.answer }}</code>
            <p>{{ exercise.explanation }}</p>
          </template>
        </div>

        <div class="mt-6 flex flex-wrap items-center gap-4 text-sm">
          <RouterLink
            v-if="result === 'correct' && next"
            :to="exerciseLink(course.id, next.id)"
            class="font-medium text-text-1 underline"
          >Next exercise →</RouterLink>
          <RouterLink
            v-else-if="result === 'correct'"
            :to="{ name: 'smtp-courses', params: { courseId: '', exerciseId: '' } }"
            class="font-medium text-text-1 underline"
          >Back to all courses</RouterLink>
          <a :href="course.source" class="text-text-2 underline" target="_blank" rel="noopener noreferrer">Upstream Go example ↗</a>
        </div>
      </section>

      <section v-else class="grid content-start gap-4 sm:grid-cols-2">
        <p v-if="route.params.courseId || route.params.exerciseId" class="text-text-2 sm:col-span-2">Exercise not found. Choose a course below.</p>
        <article v-for="item in smtpCourses" :key="item.id" class="rounded-xl border border-(--color-divider) p-5">
          <h2 class="text-lg font-semibold text-text-1">{{ item.title }}</h2>
          <p class="mt-2 text-sm text-text-2">{{ item.description }}</p>
          <p class="mt-3 text-sm text-text-3">{{ item.exercises.length }} exercises</p>
          <RouterLink :to="exerciseLink(item.id, item.exercises[0]!.id)" class="mt-4 inline-block text-sm font-medium text-text-1 underline">Start course →</RouterLink>
        </article>
      </section>
    </div>
  </div>
</template>
