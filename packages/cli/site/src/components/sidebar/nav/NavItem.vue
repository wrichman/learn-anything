<script setup lang="ts">
import UIcon, { type IconName } from '@/components/icons/UIcon.vue';

/**
 * One sidebar row, Untitled UI style: 40px tall, icon + semibold label,
 * optional trailing slot (badge, chevron, toggle). Renders a router-link
 * when `to` is set, otherwise a button.
 */
withDefaults(
  defineProps<{
    label: string;
    icon?: IconName;
    to?: string;
    active?: boolean;
    /** Sub-item of a group: no icon, label indented under the parent's label. */
    nested?: boolean;
  }>(),
  { icon: undefined, to: undefined, active: false, nested: false },
);
defineEmits<{ click: [e: MouseEvent] }>();
</script>

<template>
  <component
    :is="to ? 'router-link' : 'button'"
    :to="to"
    :type="to ? undefined : 'button'"
    class="group flex h-10 w-full items-center gap-3 rounded-md px-3 text-left text-[15px] font-semibold transition-colors duration-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-3"
    :class="[
      nested ? 'pl-11' : '',
      active
        ? 'bg-(--color-nav-active) text-(--color-nav-fg-active)'
        : 'text-(--color-nav-fg) hover:bg-(--color-nav-active) hover:text-(--color-nav-fg-active)',
    ]"
    :aria-current="active ? 'page' : undefined"
    @click="$emit('click', $event)"
  >
    <UIcon
      v-if="icon && !nested"
      :name="icon"
      :size="20"
      class="text-(--color-nav-icon) transition-colors group-hover:text-(--color-nav-icon-hover)"
      :class="active ? 'text-(--color-nav-icon-hover)' : ''"
    />
    <span class="min-w-0 flex-1 truncate">{{ label }}</span>
    <slot name="trailing" />
  </component>
</template>
