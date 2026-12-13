<script setup lang="ts">
import { takeFocusStops } from '@/composables/canTakeFocus'
import { listTarget } from '@/lantern/ringGrid'
import { nextTick, onMounted, ref } from 'vue'
import { useActEyebrow } from '@/composables/useActEyebrow'
import JournalPanel from './JournalPanel.vue'
import LanternDialog from './LanternDialog.vue'
import type { KeyHint } from './KeyLine.vue'

/**
 * The Quests window: the journal panel's quest list in a pane like the pause
 * menu's. Focus starts on the quest named `focus` (the one whose window just
 * closed), else on the first quest, else on the ✕; ↑ and ↓ move between the
 * quests, stopping at the first and the last. ✕, Escape and the dimmed game emit `close`; a press
 * in the list is also reported (`listPress`), for the layout to catch the
 * panels up first.
 */
const props = defineProps<{ focus?: string | null }>()
const emit = defineEmits<{ close: []; listPress: [event: MouseEvent] }>()
const eyebrow = useActEyebrow()
const list = ref<HTMLElement | null>(null)
const KEYS: KeyHint[] = [
  { keys: ['↑', '↓'], word: 'move' },
  { keys: ['Enter'], word: 'open' },
  { keys: ['Esc'], word: 'back' },
]

/** The quest rows that can take focus now, in order. */
function rows(): HTMLElement[] {
  return takeFocusStops(
    list.value?.querySelectorAll<HTMLElement>('.lq-quest-row') ?? [],
  )
}

onMounted(() => {
  // After the window's own first focus.
  void nextTick(() => {
    const all = rows()
    const row = all.find((r) => r.dataset.quest === props.focus) ?? all[0]
    row?.focus({ preventScroll: true })
    row?.scrollIntoView?.({ block: 'nearest' })
  })
})

/** Up and down move between the quests, stopping at the first and the last. */
function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  const all = rows()
  if (!all.length) return
  event.preventDefault()
  const at = all.indexOf(document.activeElement as HTMLElement)
  const to = listTarget(all.length, at, event.key === 'ArrowDown' ? 1 : -1)
  if (to >= 0) all[to].focus()
}
</script>

<template>
  <LanternDialog
    class="lq-quests-pane"
    title="Quests"
    :eyebrow="eyebrow"
    centered
    glass
    :key-line="KEYS"
    @close="emit('close')"
    @keydown="onKeydown"
  >
    <div ref="list" @click.capture="emit('listPress', $event)">
      <JournalPanel tab="quests" bare data-panel />
    </div>
  </LanternDialog>
</template>
