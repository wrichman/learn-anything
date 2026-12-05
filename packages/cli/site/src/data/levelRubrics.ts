/**
 * Level definitions ("rubrics") for the "Your level" step: what each company
 * expects at each engineering level, as checkable criteria with resume signals.
 *
 * None of these companies publish their full internal ladder. The criteria are
 * paraphrased from what IS public:
 *  - Amazon: the official per-level interview-prep pages on amazon.jobs / atoz.amazon
 *    (SDE I, II, III) and the years of experience in Amazon job postings.
 *  - Microsoft: the standard "Required qualifications" (years) and per-level
 *    responsibility wording in Microsoft job postings (careers.microsoft.com).
 *  - Google: "Minimum qualifications" (years) in Google job postings, plus widely
 *    cited third-party ladder write-ups for scope and leadership.
 * Treat them as a demo approximation, not as the companies' official ladders.
 */

/** A resume signal: matched against one resume bullet (or heading) at a time. */
export const SIGNALS = {
  ships: /\b(built|developed|implemented|shipped|created|wrote|contributed|coded|added)\b/i,
  endToEnd:
    /\b(end[- ]to[- ]end|from (project )?inception|rewrote|re-?wrote|re-?architected|redesigned|migrated|owned|ownership|from scratch|full life ?cycle|led the (design|development|migration))\b/i,
  design: /\b(designed|architected|architecture|design docs?|system design|technical design)\b/i,
  scale:
    /(\$\s?\d|\d+\s?%|\b\d[\d,.]*\s?(k|m|million|billion)\+?\b|\d+\s?(gb|tb|pb)\b|requests? per second|\bqps\b|\d[\d,]*\+?\s+(users|clients|customers|technicians|engineers|teams))/i,
  business: /(\$\s?\d|cost savings?|saving|revenue|time[- ]to[- ]market|developer hours)/i,
  mentoring:
    /\b(mentor\w*|coach\w*|onboard(ed|ing) (new )?(engineers|hires)|helping \d+\+? engineers|taught|teach\w*|workshops?|trained|training sessions?)\b/i,
  crossTeam:
    /\b(across \d+\+? (engineering )?teams|cross[- ](team|functional|org)|multiple teams|partner(ed|ing)? with|org[- ]wide|company[- ]wide|across the (org|organization|company))\b/i,
  leads: /\b(led|leading|lead|spearheaded|drove|driving|champion|headed|owned)\b/i,
  ambiguity:
    /\b(proof of concept|poc|prototype|from (project )?inception|new service|0 to 1|zero to one|greenfield|initiated|proposed|pioneered|first)\b/i,
  operations:
    /\b(on[- ]?call|reliability|incidents?|monitoring|alerts?|mitigat\w*|availability|outages?|sla|slo|dri|observability)\b/i,
  delivery: /\b(ahead of|on time|delivered|delivering|launched|shipped|released|deployed)\b/i,
  direction:
    /\b(technical direction|strategy|roadmap|best practices|standards?|adopt\w*|vision|reusable|framework|platform)\b/i,
} as const;

export type SignalId = keyof typeof SIGNALS;

export interface RubricCriterion {
  /** What the company expects, in plain words. */
  text: string;
  /** Met when any of these signals match a resume bullet… */
  signals: SignalId[];
  /** …in at least this many distinct bullets (default 1). */
  min?: number;
}

export interface LevelRubric {
  /** Level code on the career ladder; a rubric covers the band from this code up to the next rubric. */
  code: string;
  title: string;
  /** Years of professional experience the company asks for in its job postings. */
  minYears: number;
  criteria: RubricCriterion[];
}

export interface CompanyRubric {
  company: string;
  /** Where the definitions come from, for the "Sources" line. */
  sources: Array<{ label: string; url: string }>;
  levels: LevelRubric[];
}

export const LEVEL_RUBRICS: CompanyRubric[] = [
  {
    company: 'microsoft',
    sources: [
      {
        label: 'Microsoft job postings (required qualifications by level)',
        url: 'https://careers.microsoft.com',
      },
      {
        label: 'ShiftMag: Microsoft’s engineering career ladder',
        url: 'https://shiftmag.dev/microsofts-software-engineering-career-ladder-9318/',
      },
    ],
    levels: [
      {
        code: '59',
        title: 'Software Engineer',
        minYears: 0,
        criteria: [
          { text: 'Writes and ships code for features', signals: ['ships'] },
          { text: 'Delivers well-scoped work items', signals: ['delivery', 'ships'] },
        ],
      },
      {
        code: '61',
        title: 'Software Engineer II',
        minYears: 2,
        criteria: [
          { text: 'Owns features end to end', signals: ['endToEnd'] },
          {
            text: 'Writes design docs and identifies dependencies',
            signals: ['design', 'endToEnd'],
          },
          { text: 'Acts as DRI: monitors the service and restores it', signals: ['operations'] },
          { text: 'Delivers measurable results', signals: ['scale', 'business'] },
          { text: 'Begins mentoring newer engineers', signals: ['mentoring'] },
        ],
      },
      {
        code: '63',
        title: 'Senior Software Engineer',
        minYears: 4,
        criteria: [
          {
            text: 'Leads technical design and implementation',
            signals: ['design', 'leads'],
            min: 2,
          },
          { text: 'Provides technical leadership and mentorship', signals: ['mentoring'] },
          { text: 'Partners across teams', signals: ['crossTeam'] },
          { text: 'Establishes best practices for the team', signals: ['direction'] },
          { text: 'Business impact the org can measure', signals: ['business'] },
        ],
      },
      {
        code: '65',
        title: 'Principal Software Engineer',
        minYears: 6,
        criteria: [
          { text: 'Sets technical direction for a domain', signals: ['direction'], min: 2 },
          { text: 'Leads work that spans several teams', signals: ['crossTeam'], min: 2 },
          { text: 'Takes on ambiguous, new problem spaces', signals: ['ambiguity'] },
          { text: 'Grows other senior engineers', signals: ['mentoring'], min: 2 },
        ],
      },
    ],
  },
  {
    company: 'amazon',
    sources: [
      {
        label: 'Amazon: SDE II interview prep',
        url: 'https://atoz.amazon/en-gb/jobs/hiring-process/interview-prep/software-development-engineer-ii',
      },
      {
        label: 'Amazon: SDE III interview prep',
        url: 'https://amazon.jobs/content/en/how-we-hire/sde-iii-interview-prep',
      },
    ],
    levels: [
      {
        code: 'L4',
        title: 'SDE I',
        minYears: 0,
        criteria: [
          { text: 'Writes and ships code for team features', signals: ['ships'] },
          { text: 'Takes on operational work', signals: ['operations', 'delivery'] },
        ],
      },
      {
        code: 'L5',
        title: 'SDE II',
        minYears: 3,
        criteria: [
          { text: 'Delivers features across their full life cycle', signals: ['endToEnd'] },
          { text: 'Designs solutions with the team', signals: ['design'] },
          { text: 'Trades off feature work against operational work', signals: ['operations'] },
          { text: 'Takes ownership of results for customers', signals: ['scale', 'business'] },
          { text: 'Mentors and guides others', signals: ['mentoring'] },
        ],
      },
      {
        code: 'L6',
        title: 'SDE III',
        minYears: 5,
        criteria: [
          { text: 'Solves ambiguous problems with no clear path', signals: ['ambiguity'] },
          {
            text: 'Designs systems and leads their delivery',
            signals: ['design', 'leads'],
            min: 2,
          },
          { text: 'Influences beyond their own team', signals: ['crossTeam'] },
          { text: 'Business impact at scale', signals: ['business'] },
          { text: 'Raises the bar by mentoring', signals: ['mentoring'] },
        ],
      },
      {
        code: 'L7',
        title: 'Principal SDE',
        minYears: 10,
        criteria: [
          { text: 'Sets long-term technical direction', signals: ['direction'], min: 2 },
          { text: 'Drives work across many teams', signals: ['crossTeam'], min: 2 },
          { text: 'Invents and simplifies for new problem spaces', signals: ['ambiguity'], min: 2 },
        ],
      },
    ],
  },
  {
    company: 'google',
    sources: [
      {
        label: 'Google job postings (minimum qualifications by level)',
        url: 'https://www.google.com/about/careers/applications/jobs/results',
      },
      {
        label: 'ShiftMag: Google’s career ladder for engineers',
        url: 'https://shiftmag.dev/google-career-ladder-explained-for-engineers-10368/',
      },
    ],
    levels: [
      {
        code: 'L3',
        title: 'Software Engineer II',
        minYears: 0,
        criteria: [
          { text: 'Delivers well-scoped tasks', signals: ['ships', 'delivery'] },
          { text: 'Writes production code with the team', signals: ['ships'] },
        ],
      },
      {
        code: 'L4',
        title: 'Software Engineer III',
        minYears: 2,
        criteria: [
          { text: 'Owns complex projects end to end', signals: ['endToEnd'] },
          { text: 'Handles ambiguous requirements', signals: ['ambiguity'] },
          { text: 'Communicates across teams and functions', signals: ['crossTeam', 'mentoring'] },
          { text: 'Ships measurable impact', signals: ['scale', 'business'] },
        ],
      },
      {
        code: 'L5',
        title: 'Senior Software Engineer',
        minYears: 5,
        criteria: [
          { text: 'Leads major features or components', signals: ['leads', 'design'], min: 2 },
          {
            text: 'Works independently on complex problems',
            signals: ['endToEnd', 'ambiguity'],
            min: 2,
          },
          { text: 'Mentors other engineers', signals: ['mentoring'] },
          { text: 'Impact across their domain', signals: ['business', 'scale'], min: 2 },
        ],
      },
      {
        code: 'L6',
        title: 'Staff Software Engineer',
        minYears: 8,
        criteria: [
          { text: 'Drives projects across multiple teams', signals: ['crossTeam'], min: 2 },
          { text: 'Aligns people, process and architecture', signals: ['direction'], min: 2 },
          {
            text: 'Finds and fixes systemic problems',
            signals: ['ambiguity', 'direction'],
            min: 2,
          },
        ],
      },
    ],
  },
];

export function rubricFor(company: string): CompanyRubric | null {
  return LEVEL_RUBRICS.find((r) => r.company === company) ?? null;
}
