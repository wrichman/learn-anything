<script setup lang="ts">
import UIcon from '@/components/icons/UIcon.vue';

defineProps<{
  mobileOpen: boolean;
}>();

defineEmits<{
  toggle: [];
  close: [];
}>();
</script>

<template>
  <!-- Closed: top-left over the page. Open: just outside the sidebar, so it never covers the logo. -->
  <button
    type="button"
    class="fixed top-4 z-50 flex h-10 w-10 items-center justify-center rounded-lg border border-(--color-border) bg-(--color-bg) text-(--color-nav-fg) shadow-xs lg:hidden"
    :class="mobileOpen ? 'left-[calc(18.5rem+0.75rem)]' : 'left-4'"
    :aria-expanded="mobileOpen"
    @click="$emit('toggle')"
  >
    <span class="sr-only">Menu</span>
    <UIcon :name="mobileOpen ? 'close' : 'menu'" :size="20" />
  </button>

  <div
    v-if="mobileOpen"
    class="fixed inset-0 z-30 bg-[rgb(10_13_18/0.7)] backdrop-blur-sm lg:hidden"
    @click="$emit('close')"
  />
</template>
