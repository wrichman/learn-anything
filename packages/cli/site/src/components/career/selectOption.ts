export interface SelectOption {
  value: string;
  label: string;
  /** Shown under the label in the menu. */
  hint?: string;
  company?: { slug: string; name: string; domain?: string; logo?: string } | null;
}
