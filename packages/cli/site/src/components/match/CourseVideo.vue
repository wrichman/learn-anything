<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from '@/composables/useI18n';
import type { CourseVideo } from '@/composables/useCareerLevels';

/**
 * YouTube-style player. Shows the thumbnail until clicked, so nothing loads
 * from YouTube beyond the thumbnail image until the learner presses play.
 * The red bar along the bottom is course progress (share of lessons mastered).
 */
const props = defineProps<{
  video?: CourseVideo;
  /** Shown on the poster when there is no video. */
  fallbackTitle: string;
  /** 0–1 */
  progress: number;
  /** Full-bleed theater layout: square corners, height capped to the viewport. */
  theater?: boolean;
}>();

const { t } = useI18n();

function youtubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1) || null;
    if (!/(^|\.)youtube(-nocookie)?\.com$/.test(u.hostname)) return null;
    const v = u.searchParams.get('v');
    if (v) return v;
    const m = u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{6,})/);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

const id = computed(() => (props.video ? youtubeId(props.video.url) : null));
const playing = ref(false);
watch(id, () => (playing.value = false));

const thumb = computed(() => (id.value ? `https://i.ytimg.com/vi/${id.value}/hqdefault.jpg` : ''));
const embed = computed(() =>
  id.value ? `https://www.youtube-nocookie.com/embed/${id.value}?autoplay=1&rel=0` : '',
);
const pct = computed(() => Math.round(Math.min(1, Math.max(0, props.progress)) * 100));
</script>

<template>
  <div
    class="relative mx-auto aspect-video w-full overflow-hidden bg-black"
    :class="theater ? 'max-w-[calc(78vh*16/9)]' : 'rounded-2xl shadow-sm'"
  >
    <iframe
      v-if="playing && embed"
      :src="embed"
      :title="video?.title ?? fallbackTitle"
      class="absolute inset-0 h-full w-full"
      allow="
        accelerometer;
        autoplay;
        clipboard-write;
        encrypted-media;
        gyroscope;
        picture-in-picture;
      "
      allowfullscreen
      referrerpolicy="strict-origin-when-cross-origin"
    />

    <button
      v-else
      type="button"
      class="group absolute inset-0 block h-full w-full cursor-pointer text-left"
      :disabled="!id"
      :aria-label="`${t('video.play')}: ${video?.title ?? fallbackTitle}`"
      @click="playing = true"
    >
      <!-- Poster -->
      <img
        v-if="thumb"
        :src="thumb"
        alt=""
        class="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
      />
      <div
        v-else
        class="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,#3b4a6b,#0b0d12_70%)]"
      />
      <div
        class="absolute inset-0 bg-gradient-to-b from-black/70 via-transparent to-black/50"
        aria-hidden="true"
      />

      <!-- Title, top-left like YouTube's player chrome -->
      <div class="absolute inset-x-0 top-0 p-4 sm:p-5">
        <p class="line-clamp-2 text-base font-medium text-white drop-shadow sm:text-lg">
          {{ video?.title ?? fallbackTitle }}
        </p>
        <p v-if="video?.channel" class="mt-0.5 text-xs text-white/80">{{ video.channel }}</p>
      </div>

      <!-- Play button -->
      <span
        v-if="id"
        class="absolute left-1/2 top-1/2 flex h-12 w-[4.25rem] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-2xl bg-black/75 transition-colors group-hover:bg-[#ff0033]"
        aria-hidden="true"
      >
        <svg class="h-6 w-6 text-white" viewBox="0 0 24 24" fill="currentColor">
          <path d="M8 5.5v13l11-6.5z" />
        </svg>
      </span>
      <span
        v-else
        class="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-3 py-1 text-xs text-white/80"
      >
        {{ t('video.none') }}
      </span>

      <!-- Course progress, styled as the watched bar -->
      <span class="absolute inset-x-0 bottom-0 h-1 bg-white/25" aria-hidden="true">
        <span class="block h-full bg-[#ff0033]" :style="{ width: `${pct}%` }" />
      </span>
    </button>
  </div>
</template>
