<script setup lang="ts">
/**
 * The small disc of a second choice on the press ring (rq-o6lp): the picture
 * of the item or spell the choice is, shown once it is known to load. Until
 * then an item or spell shows its first letter, as the belt does; a word or a
 * person has no picture and shows an empty disc. The letter is drawn by CSS
 * (`data-letter`), so it is not part of the choice's words. The picture comes
 * from the same place the belt's pictures do (`useBeltPicture`). The disc is
 * not read out: the choice's button carries its name.
 */
import { computed } from 'vue'
import { useBeltPicture } from '@/composables/useBeltPicture'

const props = defineProps<{
  /** The choice's words; the first letter of an item or spell stands in while its picture is not made. */
  label: string
  /** The item or spell the choice is; absent for a person or a ware. */
  picture?: { kind: 'item' | 'spell'; name: string }
}>()

const url = useBeltPicture(
  () => props.picture?.kind ?? 'item',
  () => props.picture?.name ?? '',
)
const letter = computed(() =>
  props.picture ? props.label.trim().charAt(0).toUpperCase() : '',
)
</script>

<template>
  <span
    class="lq-ring-choice-disc"
    :data-letter="url ? undefined : letter"
    aria-hidden="true"
  >
    <img v-if="url" :src="url" alt="" class="lq-ring-choice-picture" />
  </span>
</template>

<style scoped>
.lq-ring-choice-picture {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}
.lq-ring-choice-disc::before {
  content: attr(data-letter);
  font: 600 18px/1 var(--lq-font-display);
  color: #e6c97e;
}
</style>
