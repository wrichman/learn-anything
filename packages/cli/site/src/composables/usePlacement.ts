import { computed, ref } from 'vue';
import type { CareerLevelsData } from '@/composables/useCareerLevels';
import {
  correctPlacement,
  placeFromResume,
  type CurrentLevel,
  type LevelPlacement,
} from '@/utils/levelPlacement';

export type { CurrentLevel, LevelPlacement } from '@/utils/levelPlacement';

/** Browser storage key. Other steps (target + gaps) may read it directly. */
export const PLACEMENT_STORAGE_KEY = 'learn-anything:placement';
/** The resume text, kept in this browser only, to re-check level definitions on another ladder. */
const RESUME_TEXT_KEY = 'learn-anything:placement-resume';

function loadStored(): LevelPlacement | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const v = JSON.parse(localStorage.getItem(PLACEMENT_STORAGE_KEY) ?? 'null');
    return v && v.version === 1 && typeof v.company === 'string' ? (v as LevelPlacement) : null;
  } catch {
    return null;
  }
}

const placement = ref<LevelPlacement | null>(loadStored());
const resumeText = ref<string>(
  typeof localStorage === 'undefined' ? '' : (localStorage.getItem(RESUME_TEXT_KEY) ?? ''),
);

function save(p: LevelPlacement | null, text?: string) {
  placement.value = p;
  if (text !== undefined) resumeText.value = text;
  if (typeof localStorage === 'undefined') return;
  if (p) localStorage.setItem(PLACEMENT_STORAGE_KEY, JSON.stringify(p));
  else localStorage.removeItem(PLACEMENT_STORAGE_KEY);
  if (resumeText.value && p) localStorage.setItem(RESUME_TEXT_KEY, resumeText.value);
  else localStorage.removeItem(RESUME_TEXT_KEY);
}

/**
 * The learner's level on a career ladder, placed from their resume.
 * `current` is the { company, level } pair the target-and-gaps step reads.
 */
export function usePlacement() {
  const current = computed<CurrentLevel | null>(() =>
    placement.value ? { company: placement.value.company, level: placement.value.levelCode } : null,
  );
  return {
    placement,
    current,
    resumeText,
    placeFromText(
      text: string,
      ladders: CareerLevelsData,
      source: LevelPlacement['source'] = 'resume',
    ) {
      const p = placeFromResume(text, ladders, { source });
      save(p, text);
      return p;
    },
    correct(ladders: CareerLevelsData, company: string, level: string) {
      if (placement.value) {
        save(
          correctPlacement(placement.value, ladders, company, level, resumeText.value || undefined),
        );
      }
    },
    clear: () => save(null, ''),
  };
}
