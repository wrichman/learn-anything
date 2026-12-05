export type ConceptStatus = 'mastered' | 'in_progress' | 'needs_practice' | 'unexplored';

export interface Concept {
  name: string;
  slug: string;
  status: ConceptStatus;
  confidence: number;
  practice_count: number;
  explain_count: number;
  last_explained: string | null;
  last_practiced: string | null;
  details: string[];
}

export interface Domain {
  name: string;
  slug: string;
  concepts: Concept[];
}

export interface StateV1 {
  version: 1;
  topic: string;
  slug: string;
  created: string;
  domains: Domain[];
}

export interface TopicSummary {
  slug: string;
  name: string;
  domainCount: number;
  totalConcepts: number;
  masteredCount: number;
  percentage: number;
}

export interface TopicFiles {
  sessions: string[];
  exercises: string[];
  quizzes: string[];
  /** Course reports written by the AI, e.g. reports/review-YYYY-MM-DD.md. */
  reports?: string[];
}

export interface SelectedFilePayload {
  path: string;
  type: 'markdown' | 'code';
  sourceTab?: 'topics' | 'exercises' | 'quizzes';
  /**
   * Filled in asynchronously after the file content loads.
   * The selection itself (path/type) is available synchronously.
   */
  content?: string;
}

export type OmitQuizSourceType = 'topics' | 'exercises';

/* ------------------------------------------------------------------ */
/*  Skill match (written by /learn:match into <topic>/match.json)      */
/* ------------------------------------------------------------------ */

/** green = already shown in the profile, yellow = partial evidence, red = gap. */
export type MatchRating = 'green' | 'yellow' | 'red';

export interface ConceptMatch {
  rating: MatchRating;
  /** Why: a short paraphrase of the resume/LinkedIn evidence, or what is missing. */
  evidence?: string;
}

export interface MatchV1 {
  version: 1;
  topic: string;
  created: string;
  /** Profile files the match was made from, e.g. ["profile/resume.pdf"]. */
  sources?: string[];
  /** Estimated current level on the career track (e.g. "62"), if the topic is a career course. */
  currentLevel?: string;
  targetLevel?: string;
  summary?: string;
  /** Keyed by concept slug. */
  concepts: Record<string, ConceptMatch>;
}
