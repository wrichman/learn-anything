import { ref, watch } from 'vue';

/** What the learner gave us in the quick onboarding: resume text and/or a LinkedIn link. */
export interface OnboardingProfile {
  version: 1;
  resumeText: string;
  fileName: string | null;
  linkedin: string;
  /** True when the LinkedIn link was pulled from the resume rather than typed. */
  linkedinFromResume: boolean;
  /** Target picked on the "Where do you want to go?" step. */
  target: { company: string; field: string; level: string } | null;
  /** Set once the learner reaches their gap screen; the dashboard stops redirecting here. */
  done: boolean;
}

export const ONBOARDING_STORAGE_KEY = 'la.onboarding';

const EMPTY: OnboardingProfile = {
  version: 1,
  resumeText: '',
  fileName: null,
  linkedin: '',
  linkedinFromResume: false,
  target: null,
  done: false,
};

function load(): OnboardingProfile {
  if (typeof localStorage === 'undefined') return { ...EMPTY };
  try {
    const v = JSON.parse(localStorage.getItem(ONBOARDING_STORAGE_KEY) ?? 'null');
    return v && v.version === 1 ? { ...EMPTY, ...v } : { ...EMPTY };
  } catch {
    return { ...EMPTY };
  }
}

const profile = ref<OnboardingProfile>(load());

watch(
  profile,
  (p) => {
    try {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(p));
    } catch {
      // storage blocked: the in-memory copy still drives the flow
    }
  },
  { deep: true },
);

const LINKEDIN_RE = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([a-z0-9\-_%]{2,100})\/?/i;

/** The first linkedin.com/in/<handle> link in some text, normalised, or null. */
export function extractLinkedIn(text: string): string | null {
  const m = LINKEDIN_RE.exec(text);
  return m ? `https://www.linkedin.com/in/${m[1]}` : null;
}

export function isValidLinkedIn(v: string): boolean {
  return LINKEDIN_RE.test(v.trim());
}

/** "https://www.linkedin.com/in/jane" → "linkedin.com/in/jane" */
export function shortLinkedIn(v: string): string {
  return v.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
}

/** Name = first non-empty line of the resume, when it looks like a name. */
export function resumeName(text: string): string | null {
  const first =
    text
      .split('\n')
      .map((l) => l.trim())
      .find(Boolean) ?? '';
  return first && first.length <= 60 && !/[@:|•]/.test(first) ? first : null;
}

export function useOnboarding() {
  return {
    profile,
    setResume(text: string, fileName: string | null) {
      const found = extractLinkedIn(text);
      const keepTyped = profile.value.linkedin && !profile.value.linkedinFromResume;
      profile.value = {
        ...profile.value,
        resumeText: text,
        fileName,
        ...(found && !keepTyped ? { linkedin: found, linkedinFromResume: true } : {}),
      };
    },
    clearResume() {
      profile.value = {
        ...profile.value,
        resumeText: '',
        fileName: null,
        ...(profile.value.linkedinFromResume ? { linkedin: '', linkedinFromResume: false } : {}),
      };
    },
    setLinkedIn(v: string) {
      profile.value = { ...profile.value, linkedin: v, linkedinFromResume: false };
    },
    setTarget(target: OnboardingProfile['target']) {
      profile.value = { ...profile.value, target };
    },
    markDone() {
      profile.value = { ...profile.value, done: true };
    },
    reset() {
      profile.value = { ...EMPTY };
    },
  };
}
