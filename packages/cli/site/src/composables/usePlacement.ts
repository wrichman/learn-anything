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

function save(p: LevelPlacement | null) {
  placement.value = p;
  if (typeof localStorage === 'undefined') return;
  if (p) localStorage.setItem(PLACEMENT_STORAGE_KEY, JSON.stringify(p));
  else localStorage.removeItem(PLACEMENT_STORAGE_KEY);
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
    placeFromText(
      text: string,
      ladders: CareerLevelsData,
      source: LevelPlacement['source'] = 'resume',
    ) {
      const p = placeFromResume(text, ladders, { source });
      save(p);
      return p;
    },
    correct(ladders: CareerLevelsData, company: string, level: string) {
      if (placement.value) save(correctPlacement(placement.value, ladders, company, level));
    },
    clear: () => save(null),
  };
}
