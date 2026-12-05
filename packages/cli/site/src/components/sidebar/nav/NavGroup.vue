<script setup lang="ts">
import { ref, watch } from 'vue';
import UIcon, { type IconName } from '@/components/icons/UIcon.vue';
import NavItem from './NavItem.vue';

/** A collapsible sidebar section: a row with a chevron, then its sub-items. */
const props = withDefaults(
  defineProps<{ label: string; icon: IconName; defaultOpen?: boolean; active?: boolean }>(),
  { defaultOpen: true, active: false },
);
const open = ref(props.defaultOpen);
watch(
  () => props.defaultOpen,
  (v) => (open.value = v),
);
const uid = `ng-${Math.random().toString(36).slice(2, 8)}`;
</script>

<template>
  <div>
    <NavItem
      :label="label"
      :icon="icon"
      :active="active && !open"
      :aria-expanded="open"
      :aria-controls="uid"
      @click="open = !open"
    >
      <template #trailing>
        <UIcon
          name="chevronDown"
          :size="16"
          class="text-(--color-nav-icon) transition-transform duration-200 motion-reduce:transition-none"
          :class="open ? 'rotate-180' : ''"
        />
      </template>
    </NavItem>
    <div
      :id="uid"
      class="grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none"
      :class="open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'"
    >
      <div class="overflow-hidden" :inert="!open">
        <div class="space-y-0.5 pt-0.5">
          <slot />
        </div>
      </div>
    </div>
  </div>
</template>
