<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useGameStore } from '@/stores/useGameStore'
import { useFlightStore } from '@/stores/useFlightStore'
import { withoutOwed } from '@/lantern/belt'
import { usePanelFlash } from '@/composables/usePanelFlash'
import { displayName } from '@/lantern/displayName'
import { parseCountedName } from '@/lantern/inventoryChanges'
import { renderMarkup } from '@/utils/theme'

/**
 * One part of the journal: the Bag, the Spells or the Quests (the `tab` prop),
 * under a heading of its own. Screens that are not wide show it as the section
 * their section tabs pick; the Quests window takes it `bare`, with no heading
 * or frame of its own.
 * Bag rows can be used and spells cast directly, and tapping a row's text
 * expands its full description (the toggle is named by that visible text, so
 * screen readers hear the description); a quest row opens its details
 * (QuestDialog, via the store's `showQuest`). Showing a part clears its "new"
 * dot. A thing or spell just gained is listed once its flight has landed, not
 * before.
 */
type Tab = 'bag' | 'spells' | 'quests'

const props = defineProps<{ tab: Tab; bare?: boolean }>()
const TITLES: Record<Tab, string> = {
  bag: 'Bag',
  spells: 'Spells',
  quests: 'Quests',
}
const game = useGameStore()
const flights = useFlightStore()
const { flashing, endFlash } = usePanelFlash(['quests', 'stock'])
const expanded = ref<Set<string>>(new Set())

const bag = computed(() =>
  withoutOwed(game.rawInventory, (name) => flights.owing('item', name)).map(
    (entry) => {
      const { name, count } = parseCountedName(entry.name)
      return { name, count, label: displayName(name), note: entry.description }
    },
  ),
)
const spells = computed(() =>
  withoutOwed(game.rawSpells, (name) => flights.owing('spell', name)).map(
    (entry) => {
      const { name } = parseCountedName(entry.name)
      return { name, label: displayName(name), note: entry.description }
    },
  ),
)
const quests = computed(() => [...game.activeQuests, ...game.completedQuests])

// Seeing a part clears its "new" dot, including news that arrives while open.
watch(
  [
    () => props.tab,
    () => game.bagHasNew,
    () => game.spellsHaveNew,
    () => game.questsHaveNew,
  ],
  () => {
    if (props.tab === 'bag' && game.bagHasNew) game.markSeen('bag')
    if (props.tab === 'spells' && game.spellsHaveNew) game.markSeen('spells')
    if (props.tab === 'quests' && game.questsHaveNew) game.markSeen('quests')
  },
  { immediate: true },
)

// "Open in journal" from the story: go to that quest's row (so closing its
// details comes back to it) and open its details.
const root = ref<HTMLElement | null>(null)
watch(
  () => game.questToOpen,
  async (name) => {
    if (!name) return
    game.questToOpen = null
    await nextTick()
    const row = [
      ...(root.value?.querySelectorAll<HTMLElement>('.lq-quest-row') ?? []),
    ].find((b) => b.dataset.quest === name)
    row?.scrollIntoView?.({ block: 'nearest' })
    row?.focus()
    game.showQuest(name)
  },
  { immediate: true },
)

function run(command: string): void {
  if (game.acceptInput) game.submitCommand(command)
}

/** Expand or collapse a Bag or Spells row (keys are prefixed: bag:, spell:). */
function toggle(name: string): void {
  const next = new Set(expanded.value)
  if (next.has(name)) next.delete(name)
  else next.add(name)
  expanded.value = next
}
</script>

<template>
  <section
    ref="root"
    class="lq-journal"
    :class="{ 'lq-flash': flashing, 'lq-bare': bare }"
    :aria-label="bare ? TITLES[tab] : 'Journal'"
    @animationend.self="endFlash"
  >
    <h2 v-if="!bare" class="lq-journal-title">
      {{ TITLES[tab] }}
    </h2>

    <div class="lq-panel">
      <template v-if="tab === 'bag'">
        <p v-if="!bag.length" class="lq-empty">Your bag is empty.</p>
        <ul v-else class="lq-rows">
          <li v-for="item in bag" :key="item.name" class="lq-row">
            <button
              type="button"
              class="lq-row-text"
              :aria-expanded="
                expanded.has(`bag:${item.name}`) ? 'true' : 'false'
              "
              @click="toggle(`bag:${item.name}`)"
            >
              <span class="lq-row-name lq-row-item"
                >{{ item.label
                }}<template v-if="item.count > 1">
                  ×{{ item.count }}</template
                ></span
              >
              <!-- eslint-disable vue/no-v-html -->
              <span
                :class="
                  expanded.has(`bag:${item.name}`)
                    ? 'lq-row-note-full'
                    : 'lq-row-note'
                "
                v-html="renderMarkup(item.note)"
              ></span>
              <!-- eslint-enable vue/no-v-html -->
            </button>
            <button
              type="button"
              class="lq-row-btn"
              :aria-label="`Use ${item.label}`"
              :disabled="!game.acceptInput"
              @click="run(`use ${item.name}`)"
            >
              Use
            </button>
          </li>
        </ul>
      </template>

      <template v-else-if="tab === 'spells'">
        <p v-if="!spells.length" class="lq-empty">You know no spells yet.</p>
        <ul v-else class="lq-rows">
          <li v-for="spell in spells" :key="spell.name" class="lq-row">
            <button
              type="button"
              class="lq-row-text"
              :aria-expanded="
                expanded.has(`spell:${spell.name}`) ? 'true' : 'false'
              "
              @click="toggle(`spell:${spell.name}`)"
            >
              <span class="lq-row-name lq-row-spell">{{ spell.label }}</span>
              <!-- eslint-disable vue/no-v-html -->
              <span
                :class="
                  expanded.has(`spell:${spell.name}`)
                    ? 'lq-row-note-full'
                    : 'lq-row-note'
                "
                v-html="renderMarkup(spell.note)"
              ></span>
              <!-- eslint-enable vue/no-v-html -->
            </button>
            <button
              type="button"
              class="lq-row-btn"
              :aria-label="`Cast ${spell.label}`"
              :disabled="!game.acceptInput"
              @click="run(`cast ${spell.name}`)"
            >
              Cast
            </button>
          </li>
        </ul>
      </template>

      <template v-else>
        <p v-if="!quests.length" class="lq-empty">No quests yet.</p>
        <ul v-else class="lq-rows">
          <li v-for="quest in quests" :key="quest.name" class="lq-quest">
            <button
              type="button"
              class="lq-quest-row"
              :data-quest="quest.name"
              aria-haspopup="dialog"
              @click="game.showQuest(quest.name)"
            >
              <span class="lq-quest-name">{{ quest.name }}</span>
              <span
                v-if="quest.main && !quest.done"
                class="lq-badge lq-badge-main"
                >Main</span
              >
              <span v-if="quest.done" class="lq-badge lq-badge-done">Done</span>
            </button>
          </li>
        </ul>
      </template>
    </div>
  </section>
</template>

<style scoped>
.lq-journal {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-radius: var(--lq-radius);
  border: 1px solid var(--lq-line);
  background: var(--lq-surface);
  font-family: var(--lq-font-ui);
}
/* In a window, which has the frame and the heading. */
.lq-journal.lq-bare {
  border: none;
  background: none;
}
.lq-bare .lq-panel {
  overflow: visible;
  padding: 0;
}
.lq-journal-title {
  margin: 0;
  padding: 12px 16px 4px;
  font-family: var(--lq-font-display);
  font-size: calc(20px * var(--lq-display-scale));
  font-weight: 500;
  color: var(--lq-fg);
}
.lq-panel {
  min-height: 0;
  overflow-y: auto;
  padding: 4px 16px 12px;
}
.lq-rows {
  list-style: none;
  margin: 0;
  padding: 0;
}
.lq-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: calc(10px * var(--lq-density)) 0;
  border-bottom: 1px solid var(--lq-line);
}
.lq-row-text {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.lq-row-note-full {
  display: block;
  font-size: 12px;
  color: var(--lq-muted);
}
.lq-row-name {
  display: block;
  font-size: 15px;
}
.lq-row-item {
  color: var(--lq-item);
}
.lq-row-spell {
  color: var(--lq-spell);
}
.lq-row-note {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 12px;
  color: var(--lq-muted);
}
.lq-row-btn {
  flex: 0 0 auto;
  min-height: 44px;
  min-width: 56px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--lq-line2);
  background: transparent;
  color: var(--lq-fg);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.lq-row-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.lq-quest {
  border-bottom: 1px solid var(--lq-line);
}
.lq-quest-row {
  width: 100%;
  min-height: 48px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  border: none;
  background: none;
  color: var(--lq-fg);
  font: inherit;
  font-size: 15px;
  text-align: left;
  cursor: pointer;
}
/* Room between the focus ring and the words. */
.lq-bare .lq-quest-row {
  padding-inline: 8px;
}
.lq-quest-name {
  flex: 1;
  min-width: 0;
}
.lq-badge {
  flex: 0 0 auto;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 12px;
}
.lq-badge-main {
  background: var(--lq-accent-soft);
  color: var(--lq-accent-text);
  border: 1px solid var(--lq-accent-line);
}
.lq-badge-done {
  color: var(--lq-muted);
  border: 1px solid var(--lq-line);
}
.lq-empty {
  margin: 12px 0;
  font-size: 13px;
  color: var(--lq-muted);
}
</style>
