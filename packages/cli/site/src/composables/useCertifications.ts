import { computed, ref, type Ref } from 'vue';
import defaultData from '@/data/certifications.default.json';

/**
 * Certifications: mentors certify a course (or a lesson) as accurate and
 * complete; learners earn a certification for a course once they finish it
 * and a mentor verifies their work.
 *
 * Data lives in `<.learn>/certifications.json` (served at /api/certifications);
 * the bundled default holds demo people with stock avatars.
 */

export type CertRole = 'mentor' | 'learner';

export interface CertPerson {
  id: string;
  name: string;
  /** Image URL; initials are shown when missing or broken. */
  avatar?: string;
  role: CertRole;
  headline?: string;
}

/** A mentor's sign-off on a course or lesson's content. */
export interface MentorCertification {
  person: string;
  date?: string;
}

/** A learner who completed the course or lesson, verified by a mentor. */
export interface LearnerCertification {
  person: string;
  date?: string;
  /** Mentor id who verified the learner's work. */
  verifiedBy?: string;
}

export interface CertificationRecord {
  certifiedBy?: MentorCertification[];
  learners?: LearnerCertification[];
}

export interface CourseCertification extends CertificationRecord {
  /** Topic slug of the course (a career track's `courseTopic`). */
  topic: string;
  /** Per-lesson records, keyed by concept slug. */
  lessons?: Record<string, CertificationRecord>;
}

export interface CertificationsData {
  people: CertPerson[];
  courses: CourseCertification[];
}

/** What a view needs to show: who certified it and who earned it. */
export interface CertificationSummary {
  certified: boolean;
  mentors: CertPerson[];
  learners: CertPerson[];
}

function isCertificationsData(value: unknown): value is CertificationsData {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<CertificationsData>;
  return Array.isArray(v.people) && Array.isArray(v.courses);
}

const data: Ref<CertificationsData> = ref(defaultData as unknown as CertificationsData);
const loaded = ref(false);
let pending: Promise<void> | null = null;

async function load(): Promise<void> {
  try {
    const res = await fetch('/api/certifications');
    if (res.ok) {
      const body: unknown = await res.json();
      if (isCertificationsData(body)) data.value = body;
    }
  } catch {
    // No API or no project file: keep the bundled demo data.
  } finally {
    loaded.value = true;
  }
}

const peopleById = computed(() => new Map(data.value.people.map((p) => [p.id, p])));

function summarize(record: CertificationRecord | undefined): CertificationSummary {
  const people = peopleById.value;
  const mentors = (record?.certifiedBy ?? [])
    .map((c) => people.get(c.person))
    .filter((p): p is CertPerson => !!p);
  const learners = (record?.learners ?? [])
    .map((c) => people.get(c.person))
    .filter((p): p is CertPerson => !!p);
  return { certified: mentors.length > 0, mentors, learners };
}

/** Shared, load-once certification data. */
export function useCertifications() {
  if (!pending) pending = load();

  const course = (topic: string | undefined): CertificationSummary =>
    summarize(topic ? data.value.courses.find((c) => c.topic === topic) : undefined);

  const lesson = (topic: string | undefined, concept: string): CertificationSummary =>
    summarize(data.value.courses.find((c) => c.topic === topic)?.lessons?.[concept]);

  return { data, loaded, course, lesson, reload: () => (pending = load()) };
}
