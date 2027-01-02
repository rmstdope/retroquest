<script setup lang="ts">
import { takeFocusStops } from '@/composables/canTakeFocus'
import { computed, nextTick, ref } from 'vue'
import { useGameStore } from '@/stores/useGameStore'
import {
  actLabel,
  cardKey,
  DEMO_UNREAD,
  filled,
  FROM_THE_DEMO,
  loadableSaves,
  newestLoadable,
  oldestFilled,
  savedWhen,
} from '@/lantern/saveCard'
import { saveFacts, saveKind } from '@/lantern/saveKind'
import { isGridKey, ringTarget } from '@/lantern/ringGrid'
import { useMenuRing } from '@/composables/useMenuRing'
import type { SaveSlot } from '@/types/bridge'
import LanternDialog from './LanternDialog.vue'
import type { KeyHint } from './KeyLine.vue'
import SaveThumb from './SaveThumb.vue'
import { saveWords } from '@/desktop/saveWords'

/**
 * Save or load a game: the 8 slots (and, when loading, the autosave and then
 * the quick save first) as cards with the act, room, quests and time. The
 * autosave's card says so above its room, and is never listed when saving. A save that kept the
 * picture of its room shows it first on its card, as the title page's
 * Continue card does (`SaveThumb`), with the slot's number on its corner; a
 * card without one shows the number alone. An empty slot saves
 * at once; replacing a save or loading one asks first, inside its card.
 * A load closes the dialog; a save stays, marked "Just saved" (or the
 * dialog says the save failed). A save from an older version is dimmed with
 * its reason: it cannot be picked to load, but its slot can be saved over.
 * Escape in a question cancels it first; the next Escape closes the dialog.
 * When loading, the saves the player made under a name (`save <name>`) follow
 * the slots under "Saves you named", newest first, as cards with a pencil
 * mark, the name as the headline and the same details; they load like a slot.
 * Last come the saves of the demo on this computer, under "From the demo",
 * and under that heading a line when some of them cannot be read.
 * Opened from the title page (`fromTitle`) no game is in play, so a picked
 * save loads at once, with no question, and a failed load stays here with
 * the engine's line.
 *
 * It works from the keyboard. The cream ring starts on the first empty slot
 * when saving (the oldest save when every slot is full) and on the newest
 * save when loading (with nothing loadable there is no ring, and the dialog
 * itself holds focus). The arrows walk the slots as the grid is drawn,
 * stopping at its edges (nothing wraps round) and passing over the ones that
 * cannot be used; Enter or Space picks
 * the ringed slot as a click does; a pointer entering a slot takes the ring.
 * While a question is open the arrows move only between Cancel and its
 * answer, and Escape answers Cancel and puts the ring back on the slot.
 */
const props = defineProps<{ mode: 'save' | 'load'; fromTitle?: boolean }>()
const emit = defineEmits<{ close: []; done: [] }>()
const game = useGameStore()

const NAMED_HEADING = 'Saves you named'
const OUTDATED = "Made by an older version · can't be loaded"
const saving = computed(() => props.mode === 'save')
const version = ref(0) // bumped after a save so the cards are read again
/** The key (`cardKey`) of the card asking, or just saved. */
const asking = ref<string | number | null>(null)
const justSaved = ref<string | number | null>(null)
const saveFailed = ref(false)
const list = ref<HTMLElement | null>(null)
/** While a question is open only its two buttons take the pointer's ring, not the slots. */
const ring = useMenuRing(
  '.lq-slot-btn, .lq-ask-cancel, .lq-ask-ok',
  (stop) => asking.value === null || !stop.classList.contains('lq-slot-btn'),
)

/** The saves offered for loading; none when saving. */
const loadable = computed<SaveSlot[]>(() => {
  void version.value
  return saving.value ? [] : loadableSaves(game)
})

/** The demo's saves that cannot all be read; never said when saving. */
const demoUnread = computed(() => {
  void version.value
  return !saving.value && game.getDemoSaves().unreadable
})

/** The cards above the named saves: the slots, after the game's own saves when loading. */
const cards = computed<SaveSlot[]>(() => {
  void version.value
  return saving.value
    ? game.getSaveSlots()
    : loadable.value.filter((card) => !card.demo && saveKind(card) !== 'named')
})

/** The named saves, newest first; none when saving (a name is typed). */
const namedCards = computed<SaveSlot[]>(() =>
  loadable.value.filter((card) => !card.demo && saveKind(card) === 'named'),
)

const demoCards = computed<SaveSlot[]>(() =>
  loadable.value.filter((card) => card.demo),
)

const groups = computed(() => [
  { id: 'slots', heading: '', note: '', cards: cards.value },
  ...(namedCards.value.length > 0
    ? [
        {
          id: 'named',
          heading: NAMED_HEADING,
          note: '',
          cards: namedCards.value,
        },
      ]
    : []),
  ...(demoCards.value.length > 0 || demoUnread.value
    ? [
        {
          id: 'demo',
          heading: FROM_THE_DEMO,
          note: demoUnread.value ? DEMO_UNREAD : '',
          cards: demoCards.value,
        },
      ]
    : []),
])

/** The slot the ring starts on, or null when there is none to ring. */
const startKey = computed<string | number | null>(() => {
  if (saving.value) {
    const empty = cards.value.find((card) => !filled(card))
    const start = empty ?? oldestFilled(cards.value)
    return start ? cardKey(start) : null
  }
  const start = newestLoadable(loadable.value)
  return start ? cardKey(start) : null
})

/** The key line: the arrows walk the slots (only ← → between a question's two buttons), unless there is nothing to pick. */
const keyLine = computed<KeyHint[]>(() =>
  startKey.value === null && !saving.value
    ? [{ keys: ['Esc'], word: 'back' }]
    : [
        {
          keys: asking.value === null ? ['↑', '↓', '←', '→'] : ['←', '→'],
          word: 'move',
        },
        { keys: ['Enter'], word: 'choose' },
        { keys: ['Esc'], word: 'back' },
      ],
)

/** The slot buttons that can take the ring, in reading order. */
function slotButtons(): HTMLButtonElement[] {
  return takeFocusStops(
    list.value?.querySelectorAll<HTMLButtonElement>('.lq-slot-btn') ?? [],
  )
}

/** The arrows: between the question's two buttons, or across the slot grid, as each is drawn; never round the ends. */
function onKeydown(event: KeyboardEvent): void {
  const key = event.key
  if (!isGridKey(key)) return
  const active = document.activeElement
  if (asking.value !== null) {
    event.preventDefault()
    const both = takeFocusStops(
      list.value?.querySelectorAll<HTMLElement>('.lq-ask-cancel, .lq-ask-ok') ??
        [],
    )
    const to = ringTarget(both, active, key)
    if (to) ring.ringTo(to)
    return
  }
  const buttons = slotButtons()
  if (!buttons.some((button) => button === active)) return
  event.preventDefault()
  const to = ringTarget(buttons, active, key, (button) =>
    (button.closest('li') ?? button).getBoundingClientRect(),
  )
  if (to) ring.ringTo(to)
}

/** The act a card names; a finished demo says it in its place's line instead. */
function cardAct(card: SaveSlot): string {
  return card.finished ? '' : actLabel(card.act)
}

/** The top line of an unnamed card: its act, after its kind's tag if it has one. */
function topLine(card: SaveSlot): string {
  return [saveFacts(card).tag, cardAct(card)].filter(Boolean).join(' · ')
}

/** "Act III · Mount Ember" for a named card, or '' when it has neither. */
function whereLine(card: SaveSlot): string {
  return [cardAct(card), card.room].filter(Boolean).join(' · ')
}

function percent(card: SaveSlot): number {
  const q = card.quests
  return q && q.total > 0 ? Math.round((q.completed / q.total) * 100) : 0
}

/** Focus a card (after its question's buttons went away). */
async function focusSlot(key: string | number): Promise<void> {
  await nextTick()
  list.value
    ?.querySelector<HTMLElement>(`[data-slot="${key}"] .lq-slot-btn`)
    ?.focus()
}

async function save(slot: number): Promise<void> {
  // While the act's last turn is read, a save opens the act page instead
  // (nothing to save until the next act begins): leave the way clear.
  const held = game.actEndPending
  const ok = game.saveToSlot(slot)
  if (held) {
    emit('done')
    return
  }
  asking.value = null
  justSaved.value = ok ? slot : null
  saveFailed.value = !ok
  version.value++
  await focusSlot(slot)
}

function cancel(card: SaveSlot): void {
  asking.value = null
  void focusSlot(cardKey(card))
}

function load(card: SaveSlot): void {
  game.loadSave(card)
  emit('done')
}

/** Ask in the card, with focus on Cancel (the safe answer). */
async function ask(card: SaveSlot): Promise<void> {
  asking.value = cardKey(card)
  await nextTick()
  list.value?.querySelector<HTMLElement>('.lq-ask-cancel')?.focus()
}

function pick(card: SaveSlot): void {
  ring.choose()
  justSaved.value = null
  if (props.fromTitle) {
    if (game.loadFromTitle(card)) emit('close')
    return
  }
  if (saving.value && !filled(card)) void save(card.slot)
  else void ask(card)
}

function confirm(card: SaveSlot): void {
  if (saving.value) void save(card.slot)
  else load(card)
}

/** What the card is called, the demo's said to be the demo's. */
const slotName = (card: SaveSlot) =>
  card.demo
    ? `${saveFacts(card).name(card)} from the demo`
    : saveFacts(card).name(card)

/** The card's name: what it does, then what the card shows (if known). */
function cardLabel(card: SaveSlot): string {
  const name = slotName(card)
  if (!filled(card)) return `${saving.value ? 'Save to' : 'Empty'} ${name}`
  const quests = card.quests
    ? `${card.quests.completed} of ${card.quests.total} quests`
    : ''
  const details = [cardAct(card), card.room, quests, savedWhen(card.timestamp)]
    .filter(Boolean)
    .join(', ')
  const action = `${saving.value ? 'Save to' : 'Load'} ${name}`
  const label = details ? `${action}: ${details}` : action
  return card.outdated ? `${label}. ${OUTDATED}` : label
}

/** The lines naming where saves are kept, here. */
const words = saveWords()
</script>

<template>
  <LanternDialog
    :title="saving ? 'Save game' : 'Load game'"
    eyebrow="Game"
    glass
    :key-line="keyLine"
    :start-on-panel="startKey === null && !saving"
    @close="emit('close')"
    @focusin="ring.onFocusIn"
    @mousemove="ring.onMove"
  >
    <p class="lq-intro">
      {{
        saving
          ? 'Pick a slot. A slot in use asks before it is replaced.'
          : 'Pick a save to go back to.'
      }}
    </p>
    <p v-if="saveFailed" class="lq-save-error" role="alert">
      {{ words.saveFailed }}
    </p>
    <p
      v-if="fromTitle && game.titleLoadError"
      class="lq-save-error"
      role="alert"
    >
      {{ game.titleLoadError }}
    </p>
    <div ref="list" @keydown="onKeydown">
      <template v-for="group in groups" :key="group.id">
        <h3 v-if="group.heading" class="lq-named-heading">
          {{ group.heading }}
        </h3>
        <p v-if="group.note" class="lq-save-error">{{ group.note }}</p>
        <ul
          v-if="group.cards.length > 0"
          class="lq-slots"
          :class="{ 'lq-named': group.id === 'named' }"
          :aria-label="group.heading || undefined"
        >
          <li
            v-for="card in group.cards"
            :key="cardKey(card)"
            :data-slot="cardKey(card)"
            class="lq-slot"
            data-ring="slot"
            :class="{
              'lq-slot-filled': filled(card),
              'lq-slot-old': card.outdated,
              'lq-slot-on':
                asking === cardKey(card) || justSaved === cardKey(card),
            }"
          >
            <button
              type="button"
              class="lq-slot-btn"
              :disabled="!saving && (!filled(card) || card.outdated)"
              :aria-label="cardLabel(card)"
              :data-autofocus="startKey === cardKey(card) ? '' : undefined"
              @click="pick(card)"
            >
              <span
                class="lq-slot-lead"
                :class="{ 'lq-slot-pictured': filled(card) && card.picture }"
              >
                <SaveThumb
                  v-if="filled(card)"
                  :save="card"
                  class="lq-slot-thumb"
                />
                <span
                  class="lq-slot-badge"
                  :class="{ 'lq-slot-quick': saveFacts(card).plainBadge }"
                  aria-hidden="true"
                  >{{ saveFacts(card).badge(card) }}</span
                >
              </span>
              <span class="lq-slot-main" aria-hidden="true">
                <template v-if="saveKind(card) === 'named'">
                  <span class="lq-slot-room">{{ card.name }}</span>
                  <span class="lq-slot-meta">
                    <span>{{
                      whereLine(card) || savedWhen(card.timestamp)
                    }}</span>
                  </span>
                  <span v-if="whereLine(card)" class="lq-slot-meta">
                    <template v-if="card.quests">
                      <span class="lq-track"
                        ><span
                          class="lq-fill"
                          :style="{ width: `${percent(card)}%` }"
                        ></span
                      ></span>
                      <span
                        >{{ card.quests.completed }} of
                        {{ card.quests.total }} quests</span
                      >
                    </template>
                    <span>{{ savedWhen(card.timestamp) }}</span>
                  </span>
                  <span v-if="card.outdated" class="lq-slot-why">{{
                    OUTDATED
                  }}</span>
                </template>
                <template v-else-if="filled(card)">
                  <span class="lq-slot-act">{{ topLine(card) }}</span>
                  <span class="lq-slot-room">{{
                    card.room ?? saveFacts(card).headline
                  }}</span>
                  <span class="lq-slot-meta">
                    <template v-if="card.quests">
                      <span class="lq-track"
                        ><span
                          class="lq-fill"
                          :style="{ width: `${percent(card)}%` }"
                        ></span
                      ></span>
                      <span
                        >{{ card.quests.completed }} of
                        {{ card.quests.total }} quests</span
                      >
                    </template>
                    <span>{{ savedWhen(card.timestamp) }}</span>
                  </span>
                  <span v-if="card.outdated" class="lq-slot-why">{{
                    OUTDATED
                  }}</span>
                </template>
                <span v-else class="lq-slot-empty">{{
                  saving ? 'Empty slot · tap to save here' : 'Empty slot'
                }}</span>
                <span v-if="justSaved === cardKey(card)" class="lq-new"
                  >Just saved</span
                >
              </span>
              <span v-if="card.outdated" class="lq-slot-lock" aria-hidden="true"
                >⊘</span
              >
            </button>
            <div
              v-if="asking === cardKey(card)"
              class="lq-ask"
              role="group"
              :aria-label="`${saving ? 'Replace' : 'Load'} ${slotName(card)}`"
              @keydown.escape.stop="cancel(card)"
            >
              <span class="lq-ask-text">{{
                saving
                  ? 'Replace this save with your current game?'
                  : 'Load this save? Anything since your last save is lost.'
              }}</span>
              <span class="lq-ask-buttons">
                <button
                  type="button"
                  class="lq-ask-cancel"
                  data-ring
                  @click="(ring.choose(), cancel(card))"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  class="lq-ask-ok"
                  data-ring
                  @click="(ring.choose(), confirm(card))"
                >
                  {{ saving ? 'Replace' : 'Load' }}
                </button>
              </span>
            </div>
          </li>
        </ul>
      </template>
    </div>
    <p class="lq-footnote">{{ words.footnote }}</p>
  </LanternDialog>
</template>

<style scoped>
.lq-intro {
  margin: 0 0 12px;
  font-size: 14px;
  color: var(--lq-muted);
}
.lq-save-error {
  margin: 0 0 12px;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--lq-failure-soft);
  color: var(--lq-failure);
  font-size: 14px;
}
.lq-slots {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: var(--lq-ring-gap);
}
.lq-named-heading {
  margin: 18px 0 8px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--lq-muted);
}
/* A card as tall as its row (a snapshot card beside it) keeps its button's words in the middle. */
.lq-slot {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 12px;
  border: 1px dashed var(--lq-line2);
}
.lq-slot > .lq-slot-btn {
  flex: 1;
}
.lq-slot-filled {
  border-style: solid;
  background: var(--lq-raised);
}
.lq-slot-old {
  background: transparent;
}
.lq-slot-on {
  border-color: var(--lq-accent-line);
  background: var(--lq-accent-soft);
}
.lq-slot-btn {
  width: 100%;
  min-height: 64px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: none;
  background: none;
  color: var(--lq-fg);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.lq-slot-btn:focus {
  outline: none;
}
.lq-slot-btn:disabled {
  opacity: 0.55;
  cursor: default;
}
/*
 * The card's lead: the number alone, or, on a save that kept the picture of
 * its room, the picture's place with the number on its corner. The place is
 * kept while the picture loads and while it is not made yet, so the cards do
 * not shift and their words line up.
 */
.lq-slot-lead {
  flex: 0 0 auto;
  position: relative;
  display: flex;
}
.lq-slot-pictured {
  width: 84px;
  aspect-ratio: 16 / 9;
  border-radius: 9px;
  background: color-mix(in srgb, var(--lq-fg) 8%, transparent);
}
.lq-slot-thumb {
  width: 100%;
}
.lq-slot-old .lq-slot-thumb {
  opacity: 0.5;
}
.lq-slot-pictured .lq-slot-badge {
  position: absolute;
  left: -6px;
  bottom: -6px;
  width: 24px;
  height: 24px;
  border-radius: 12px;
  background: var(--lq-surface);
  font-size: 12px;
}
/* The quick save and the autosave keep their amber on the corner, dimmed with an older save. */
.lq-slot-pictured .lq-slot-quick {
  background: var(--lq-accent);
  color: var(--lq-on-accent);
}
.lq-slot-old .lq-slot-pictured .lq-slot-quick {
  background: var(--lq-line2);
  color: var(--lq-muted);
}
.lq-slot-badge {
  flex: 0 0 auto;
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 17px;
  border: 1px solid var(--lq-line2);
  font-family: var(--lq-font-display);
  font-size: 16px;
  color: var(--lq-muted);
}
.lq-slot-filled .lq-slot-badge {
  border-color: var(--lq-accent-line);
  color: var(--lq-accent-text);
}
.lq-slot .lq-slot-quick {
  border: none;
  background: var(--lq-accent);
  color: var(--lq-on-accent);
}
.lq-slot-old .lq-slot-badge {
  border-color: var(--lq-line2);
  color: var(--lq-muted);
}
.lq-slot-old .lq-slot-quick {
  background: var(--lq-line2);
  color: var(--lq-muted);
}
.lq-slot-old .lq-slot-main {
  opacity: 0.6;
}
.lq-slot-old .lq-slot-act {
  color: var(--lq-muted);
}
.lq-slot-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.lq-slot-act {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--lq-accent-text);
}
/* The whole room name, on a second line when the card's words leave too little width (a room picture). */
.lq-slot-room {
  font-family: var(--lq-font-display);
  font-size: 16px;
  overflow-wrap: break-word;
}
.lq-slot-meta {
  margin-top: 4px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 10px;
  font-size: 12px;
  color: var(--lq-muted);
}
.lq-track {
  width: 48px;
  height: 4px;
  border-radius: 2px;
  background: var(--lq-line);
  overflow: hidden;
}
.lq-fill {
  display: block;
  height: 4px;
  background: var(--lq-accent);
}
.lq-slot-why {
  margin-top: 4px;
  font-size: 12px;
  color: var(--lq-failure);
}
.lq-slot-lock {
  flex: 0 0 auto;
  font-size: 15px;
  color: var(--lq-muted);
}
.lq-slot-empty {
  font-size: 13px;
  color: var(--lq-muted);
}
/* Under the card's words, so the tag takes no width from the room name. */
.lq-new {
  margin-top: 4px;
  font-size: 11px;
  font-weight: 600;
  color: var(--lq-accent-text);
}
.lq-ask {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid var(--lq-accent-line);
}
.lq-ask-text {
  flex: 1 1 180px;
  font-size: 13px;
}
.lq-ask-buttons {
  display: flex;
  gap: 8px;
}
.lq-ask-cancel,
.lq-ask-ok {
  min-height: 44px;
  padding: 0 14px;
  border-radius: 10px;
  font: inherit;
  font-size: 14px;
  cursor: pointer;
}
.lq-ask-cancel {
  border: 1px solid var(--lq-line2);
  background: transparent;
  color: var(--lq-fg);
}
.lq-ask-ok {
  border: none;
  background: var(--lq-accent);
  color: var(--lq-on-accent);
  font-weight: 600;
}
.lq-footnote {
  margin: 14px 0 0;
  font-size: 12px;
  color: var(--lq-muted);
}
</style>
