import { ref } from 'vue';

/**
 * A request from the sidebar outline to open one lesson on the Skill match page.
 * `n` changes on every request, so asking for the same lesson twice still fires.
 */
export interface LessonFocus {
  topic: string;
  concept: string;
  n: number;
}

const focus = ref<LessonFocus | null>(null);
let counter = 0;

export function useLessonFocus() {
  function request(topic: string, concept: string) {
    focus.value = { topic, concept, n: ++counter };
  }
  return { focus, request };
}
