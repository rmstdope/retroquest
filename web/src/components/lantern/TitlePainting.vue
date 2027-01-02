<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  pictureExists,
  roomPictureUrl,
  titlePictureUrl,
} from '@/lantern/roomPicture'
import { useReducedMotion } from '@/composables/useReducedMotion'
import type { ImageZoom, MotionSpec } from '@/lantern/roomMotion'
import type { PictureSize } from '@/lantern/roomMotionScene'
import TitleMotion from './TitleMotion.vue'

/**
 * The painting behind the title page and the demo's last page: the title
 * picture Content Studio makes, or the opening dream's picture until it is
 * made; while neither has loaded nothing is drawn and the page's plain
 * background stands in.
 *
 * The painting and the movement drawn on it (`motion`) zoom slowly in and back
 * together (`zoom`, none when null). The effects are only drawn over the title
 * picture, never over the dream that stands in for it. Under Reduce motion
 * nothing moves. The page that shows it says how it fades in.
 */
const props = defineProps<{
  motion: MotionSpec[]
  zoom: ImageZoom | null
  pictureSize: PictureSize
}>()
const reduced = useReducedMotion()

/** The picture's URL: the title picture, or the dream's until it is made; '' until one has loaded. */
const picture = ref('')
/** Whether the picture up is the title picture itself, not the dream that stands in. */
const isTitlePicture = computed(() => picture.value === titlePictureUrl())
void (async (): Promise<void> => {
  for (const url of [titlePictureUrl(), roomPictureUrl('Act1', 'TheDream')]) {
    if (await pictureExists(url)) {
      picture.value = url
      return
    }
  }
})()
</script>

<template>
  <div v-if="picture" class="lq-title-art" aria-hidden="true">
    <div
      class="lq-title-drift"
      :class="{ 'lq-title-drift-on': props.zoom && !reduced }"
      :style="
        props.zoom
          ? {
              '--lq-title-zoom-seconds': `${props.zoom.seconds}s`,
              '--lq-title-zoom-percent': props.zoom.percent,
            }
          : undefined
      "
    >
      <div
        class="lq-title-picture"
        :style="{ backgroundImage: `url('${picture}')` }"
      ></div>
      <TitleMotion
        :motion="isTitlePicture ? props.motion : []"
        :src="picture"
        :picture-size="props.pictureSize"
      />
    </div>
  </div>
</template>

<style scoped>
.lq-title-art {
  position: fixed;
  inset: 0;
  overflow: hidden;
  opacity: 0;
}
.lq-title-drift {
  position: absolute;
  inset: 0;
}
.lq-title-drift-on {
  animation: lq-title-drift var(--lq-title-zoom-seconds) ease-in-out infinite
    alternate;
}
.lq-title-picture {
  position: absolute;
  inset: 0;
  background: center / cover no-repeat;
}
/* The size is the team's, in percent; the shift is the rooms' (a sixth, and a tenth, of it). */
@keyframes lq-title-drift {
  from {
    transform: scale(1);
  }
  to {
    transform: scale(calc(1 + var(--lq-title-zoom-percent) / 100))
      translate(
        calc(var(--lq-title-zoom-percent) * -0.1667%),
        calc(var(--lq-title-zoom-percent) * -0.1%)
      );
  }
}
</style>
