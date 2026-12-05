<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { smtpCourses } from '@/data/smtpCourses';
import { highlightCode } from '@/utils/highlight';

const route = useRoute();
const course = computed(() => smtpCourses.find((item) => item.id === route.params.courseId));
const exercise = computed(() => course.value?.exercises.find((item) => item.id === route.params.exerciseId));
const position = computed(() => course.value && exercise.value ? course.value.exercises.indexOf(exercise.value) : -1);
const next = computed(() => position.value < 0 ? undefined : course.value?.exercises[position.value + 1]);

const placeholder = '/* TODO */';
const starter = computed(() => exercise.value ? exercise.value.before + placeholder + exercise.value.after : '');
const code = ref('');
const highlighted = computed(() => highlightCode(code.value + '\n', 'go'));
const lineCount = computed(() => code.value.split('\n').length);
const editor = ref<HTMLTextAreaElement>();
const highlightLayer = ref<HTMLElement>();
const gutter = ref<HTMLElement>();
const result = ref<'correct' | 'incomplete' | 'incorrect'>();
const hintOpen = ref(false);
const solutionOpen = ref(false);
const completed = ref(new Set<string>());
const catalogLink = { name: 'smtp-courses', params: { courseId: '', exerciseId: '' } };

function exerciseLink(courseId: string, exerciseId: string) {
  return { name: 'smtp-courses', params: { courseId, exerciseId } };
}

function exerciseKey(courseId: string, exerciseId: string) {
  return `${courseId}/${exerciseId}`;
}

function syncScroll() {
  if (!editor.value || !highlightLayer.value || !gutter.value) return;
  highlightLayer.value.scrollTop = editor.value.scrollTop;
  highlightLayer.value.scrollLeft = editor.value.scrollLeft;
  gutter.value.scrollTop = editor.value.scrollTop;
}

function resetEditor() {
  code.value = starter.value;
  result.value = undefined;
  solutionOpen.value = false;
  if (editor.value) {
    editor.value.scrollTop = 0;
    editor.value.scrollLeft = 0;
    syncScroll();
  }
}

watch(exercise, () => {
  hintOpen.value = false;
  resetEditor();
}, { immediate: true });

function tokens(source: string) {
  return source.match(/[A-Za-z_][A-Za-z_0-9]*|"(?:\\.|[^"\\])*"|[^\s]/g) ?? [];
}

function runChecks() {
  if (!course.value || !exercise.value) return;
  if (code.value.includes(placeholder)) {
    result.value = 'incomplete';
    return;
  }
  const { before, after, answer } = exercise.value;
  const expected = tokens(before + answer + after).join(' ');
  const withSemicolon = tokens(before + answer + ';' + after).join(' ');
  const actual = tokens(code.value).join(' ');
  result.value = actual === expected || (after.startsWith('\n') && actual === withSemicolon)
    ? 'correct'
    : 'incorrect';
  if (result.value === 'correct') completed.value.add(exerciseKey(course.value.id, exercise.value.id));
}
</script>

<template>
  <main v-if="course && exercise" class="lab">
    <header class="lab-header">
      <RouterLink :to="catalogLink" class="lab-back">← Go SMTP courses</RouterLink>
      <div class="lab-steps">
        <span class="text-sm font-medium">Exercise {{ position + 1 }} of {{ course.exercises.length }}</span>
        <nav class="flex gap-2" aria-label="Course exercises">
          <RouterLink
            v-for="(item, index) in course.exercises"
            :key="item.id"
            :to="exerciseLink(course.id, item.id)"
            :aria-label="item.title"
            :class="{ passed: completed.has(exerciseKey(course.id, item.id)) }"
          >{{ index + 1 }}</RouterLink>
        </nav>
      </div>
    </header>

    <div class="lab-grid">
      <article class="lab-panel lab-guide">
        <p class="lab-label">{{ course.title }}</p>
        <h1>{{ exercise.title }}</h1>
        <p class="lab-copy">{{ exercise.concept }}</p>
        <div class="lab-task">
          <h2>Your task</h2>
          <p class="lab-copy">{{ exercise.prompt }}</p>
          <p class="lab-copy">Replace <code>/* TODO */</code> in the editor, then select <strong>Run checks</strong>.</p>
        </div>
        <button type="button" class="lab-secondary" :aria-expanded="hintOpen" aria-controls="lab-hint" @click="hintOpen = !hintOpen">
          {{ hintOpen ? 'Hide hint' : 'Show hint' }}
        </button>
        <p v-if="hintOpen" id="lab-hint" class="lab-copy mt-3">{{ exercise.hint }}</p>
        <a :href="course.source" class="lab-source" target="_blank" rel="noopener noreferrer">View upstream Go example ↗</a>
      </article>

      <section class="lab-panel lab-editor" aria-labelledby="lab-editor-heading">
        <div class="lab-panel-header">
          <h2 id="lab-editor-heading">exercise.go</h2>
          <span>Go</span>
        </div>
        <div class="lab-editor-body">
          <div ref="gutter" class="lab-gutter" aria-hidden="true">
            <div v-for="line in lineCount" :key="line">{{ line }}</div>
          </div>
          <div class="lab-code">
            <pre ref="highlightLayer" aria-hidden="true" class="lab-highlight"><code v-html="highlighted" /></pre>
            <textarea
              ref="editor"
              v-model="code"
              aria-label="Go code editor"
              spellcheck="false"
              autocomplete="off"
              autocorrect="off"
              autocapitalize="off"
              wrap="off"
              @scroll="syncScroll"
              @input="result = undefined"
              @keydown.ctrl.enter.prevent="runChecks"
              @keydown.meta.enter.prevent="runChecks"
            />
          </div>
        </div>
        <div class="lab-actions">
          <button type="button" class="lab-primary" @click="runChecks">Run checks</button>
          <button type="button" class="lab-secondary" @click="resetEditor">Reset code</button>
        </div>
      </section>

      <aside class="lab-panel lab-results" aria-labelledby="lab-result-heading">
        <div class="lab-panel-header"><h2 id="lab-result-heading">Results</h2></div>
        <div class="lab-result-body">
          <div role="status" class="min-w-0">
            <template v-if="result === 'correct'">
              <p class="lab-status is-pass">Check passed</p>
              <p class="lab-copy">{{ exercise.explanation }}</p>
            </template>
            <template v-else-if="result">
              <p class="lab-status is-retry">Try again</p>
              <p class="lab-copy">
                {{ result === 'incomplete'
                  ? 'Replace the TODO in the editor before running the check.'
                  : 'The code doesn’t match this exercise. Check the hint and change only the TODO portion.' }}
              </p>
            </template>
            <template v-else>
              <p class="lab-status">Ready to check</p>
              <p class="lab-copy">Run checks to see feedback here.</p>
            </template>
          </div>
          <button
            v-if="result === 'incorrect' && !solutionOpen"
            type="button"
            class="lab-secondary"
            @click="solutionOpen = true"
          >Show solution</button>
          <template v-if="solutionOpen && result !== 'correct'">
            <pre class="lab-solution"><code>{{ exercise.answer }}</code></pre>
            <p class="lab-copy">{{ exercise.explanation }}</p>
          </template>
          <RouterLink
            v-if="result === 'correct' && next"
            :to="exerciseLink(course.id, next.id)"
            class="lab-primary"
          >Next exercise →</RouterLink>
          <RouterLink v-else-if="result === 'correct'" :to="catalogLink" class="lab-primary">Back to courses</RouterLink>
        </div>
      </aside>
    </div>
  </main>

  <main v-else class="mx-auto max-w-4xl px-4 py-8 sm:px-6">
    <RouterLink :to="{ name: 'mentors' }" class="text-sm font-medium text-text-2">← Mentor lessons</RouterLink>
    <h1 class="mt-6 text-3xl font-bold text-text-1">Go SMTP courses</h1>
    <p v-if="route.params.courseId || route.params.exerciseId" class="mt-2 text-text-2">Exercise not found. Choose a course below.</p>
    <section class="mt-6 grid gap-4 sm:grid-cols-2">
      <article v-for="item in smtpCourses" :key="item.id" class="rounded-xl border border-(--color-divider) p-5">
        <h2 class="text-lg font-semibold text-text-1">{{ item.title }}</h2>
        <p class="mt-2 text-sm text-text-2">{{ item.description }}</p>
        <p class="mt-3 text-sm text-text-3">{{ item.exercises.length }} exercises</p>
        <RouterLink :to="exerciseLink(item.id, item.exercises[0]!.id)" class="mt-4 inline-block text-sm font-medium text-text-1 underline">Start course →</RouterLink>
      </article>
    </section>
  </main>
</template>

<style scoped>
.lab {
  min-height: 100dvh;
  background: var(--color-page);
  color: var(--color-ink);
  --lab-accent: #b5f3d8;
  --lab-editor: #162226;
}
.lab-header, .lab-steps, .lab-steps nav, .lab-panel-header, .lab-actions {
  display: flex;
  align-items: center;
}
.lab-header {
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  padding: 1.1rem clamp(1rem, 3vw, 2.5rem);
  border-bottom: 1px solid var(--color-divider);
}
.lab-back, .lab-source { font-size: 0.875rem; text-decoration: underline; text-underline-offset: 0.25em; }
.lab-steps { gap: 0.8rem; }
.lab-steps a {
  display: grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  border: 1px solid var(--color-divider);
  border-radius: 50%;
  font-size: 0.75rem;
}
.lab-steps a.router-link-exact-active, .lab-steps a.passed { background: var(--lab-accent); color: #122622; }
.lab-grid {
  display: grid;
  gap: 1rem;
  padding: 1rem clamp(1rem, 3vw, 2.5rem) 2rem;
  grid-template-columns: minmax(0, 1fr);
}
@media (min-width: 72rem) {
  .lab-grid { grid-template-columns: minmax(15rem, 0.9fr) minmax(24rem, 1.65fr) minmax(13rem, 0.75fr); }
}
.lab-panel {
  min-width: 0;
  align-self: start;
  border: 1px solid var(--color-divider);
  border-radius: 0.85rem;
  overflow: hidden;
  background: var(--color-bg);
}
.lab-guide, .lab-result-body { padding: 1.25rem; }
.lab-label { margin: 0; font-size: 0.8rem; font-weight: 600; }
.lab-guide h1 { margin: 0.6rem 0 1rem; font-size: clamp(1.4rem, 2vw, 2rem); line-height: 1.15; }
.lab-task { margin-top: 1.25rem; padding-top: 1rem; border-top: 1px solid var(--color-divider); }
.lab-task h2, .lab-panel-header h2 { font-size: 0.9rem; font-weight: 650; margin: 0; }
.lab-copy { margin: 0.65rem 0 1rem; font-size: 0.9rem; line-height: 1.65; }
.lab-source { display: block; margin-top: 1.25rem; }
.lab-panel-header { padding: 0.85rem 1rem; justify-content: space-between; border-bottom: 1px solid var(--color-divider); }
.lab-panel-header span { font-size: 0.75rem; }
.lab-editor { background: var(--lab-editor); color: #e4f3ef; }
.lab-editor .lab-panel-header { border-color: #435452; }
.lab-editor-body { display: grid; grid-template-columns: 3ch minmax(0, 1fr); min-height: 19rem; height: min(52vh, 31rem); }
.lab-code { position: relative; min-width: 0; }
.lab-gutter, .lab-highlight, .lab-highlight code, .lab-code textarea {
  font: 0.875rem/1.6 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  tab-size: 4;
}
.lab-gutter { overflow: hidden; padding-top: 1rem; text-align: right; color: #9db3ae; user-select: none; }
.lab-highlight, .lab-code textarea {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  margin: 0 !important;
  border: 0;
  border-radius: 0;
  padding: 1rem !important;
  white-space: pre;
}
.lab-highlight { overflow: hidden; background: transparent !important; pointer-events: none; }
.lab-highlight code { padding: 0 !important; color: #e4f3ef; background: transparent !important; }
.lab-code textarea {
  overflow: auto;
  resize: none;
  color: transparent;
  caret-color: #fff;
  background: transparent;
}
.lab-code textarea:focus-visible { outline: 2px solid #74e2ba; outline-offset: -2px; }
.lab-code textarea::selection { color: transparent; background: #72d8ad50; }
.lab-highlight :deep(.hljs-keyword), .lab-highlight :deep(.hljs-type) { color: #c2a9ff; }
.lab-highlight :deep(.hljs-string), .lab-highlight :deep(.hljs-number) { color: #f4d388; }
.lab-highlight :deep(.hljs-comment) { color: #a3d8bf; }
.lab-highlight :deep(.hljs-title) { color: #8be1da; }
.lab-actions { gap: 0.75rem; padding: 0.85rem 1rem; border-top: 1px solid #435452; }
.lab-primary, .lab-secondary {
  display: inline-block;
  padding: 0.55rem 0.85rem;
  border-radius: 0.5rem;
  font-size: 0.85rem;
  font-weight: 600;
}
.lab-primary { background: var(--lab-accent); color: #102623; }
.lab-secondary { border: 1px solid var(--color-divider); color: inherit; }
.lab-editor .lab-secondary { border-color: #617775; }
.lab-status { margin: 0; font-size: 0.85rem; font-weight: 700; }
.lab-status.is-pass, .lab-status.is-retry { display: inline-block; padding: 0.3rem 0.55rem; border-radius: 0.4rem; }
.lab-status.is-pass { background: #d6f6e7; color: #164d3b; }
.lab-status.is-retry { background: #fdeac7; color: #633c07; }
.lab-solution { overflow-x: auto; margin: 0.75rem 0; }
</style>
