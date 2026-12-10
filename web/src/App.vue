<script setup lang="ts">
import { onMounted } from 'vue'
import { useGameStore } from './stores/useGameStore'
import { useBridge } from './composables/useBridge'
import { useAppearance } from './composables/useAppearance'
import { useNoTabWalk } from './composables/useNoTabWalk'
import { desktopShell } from './desktop/shell'
import LanternLayout from './components/lantern/LanternLayout.vue'
import LanternLoading from './components/lantern/LanternLoading.vue'

const store = useGameStore()
const bridge = useBridge()
useAppearance()
useNoTabWalk()

/** Start over after a failed load: a fresh page restarts the engine cleanly. */
function reload(): void {
  window.location.reload()
}

function requestFullscreenOnFirstInteraction() {
  // The desktop game keeps full screen the way the player left it.
  if (
    desktopShell() ||
    !('ontouchstart' in window) ||
    !document.documentElement.requestFullscreen
  )
    return

  function onFirstInteraction() {
    document.documentElement.requestFullscreen().catch(() => {})
    window.removeEventListener('touchstart', onFirstInteraction)
    window.removeEventListener('click', onFirstInteraction)
  }

  window.addEventListener('touchstart', onFirstInteraction, { once: true })
  window.addEventListener('click', onFirstInteraction, { once: true })
}

onMounted(async () => {
  store.setBridge(bridge)
  // The patches that have been made are known before the first picture comes up,
  // so none of them fades in on arrival (a failed fetch just leaves none).
  await store.loadImageManifest()
  store.initGame()
  requestFullscreenOnFirstInteraction()
})
</script>

<template>
  <LanternLoading
    v-if="store.loading"
    :status="store.loadingStatus"
    :failed="store.loadFailed"
    @retry="reload"
  />
  <LanternLayout v-else />
</template>
