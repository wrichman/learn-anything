import { useRouter } from 'vue-router';
import { loadTopic } from '@/composables/useTopicData';
import { headingSlug } from '@/utils/slug';

/**
 * Opens a career course topic at the section (domain) for one promotion.
 * The knowledge map renders after navigation, so the scroll retries briefly
 * until the heading exists.
 */
export function useCourseNavigation() {
  const router = useRouter();

  function sectionHash(topic: string, domainSlug: string): string {
    const domain = loadTopic(topic)?.domains.find((d) => d.slug === domainSlug);
    return domain ? `#${headingSlug(domain.name)}` : '';
  }

  async function openCourse(topic: string, domainSlug?: string) {
    const hash = domainSlug ? sectionHash(topic, domainSlug) : '';
    await router.push({ path: `/topics/${topic}`, hash });
    if (!hash) return;
    for (let i = 0; i < 20; i++) {
      const el = document.querySelector(hash);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      await new Promise((r) => setTimeout(r, 50));
    }
  }

  return { openCourse };
}
