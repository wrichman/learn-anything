import { provide, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

export type ViewMode = 'map' | 'progress' | 'match';

export function useViewMode() {
  const route = useRoute();
  const router = useRouter();

  const viewMode = ref<ViewMode>('map');
  provide('viewMode', viewMode);

  function setMode(mode: ViewMode, syncUrl = true): void {
    if (viewMode.value === mode) return;
    viewMode.value = mode;
    if (!syncUrl) return;
    const query = { ...route.query };
    if (mode === 'map') delete query.view;
    else query.view = mode;
    router.replace({ query });
  }

  provide('setViewMode', setMode);

  function restoreFromRoute(): void {
    const view = route.query.view;
    viewMode.value = view === 'progress' || view === 'match' ? view : 'map';
  }

  // Follow the URL: a new topic, or a link that asks for a view (?view=match).
  watch(
    () => [route.params.slug, route.query.view],
    () => restoreFromRoute(),
    { immediate: true },
  );
}
