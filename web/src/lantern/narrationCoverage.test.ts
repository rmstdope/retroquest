/**
 * What Act I's narration script (`tts/act1/script.json`) holds: each give
 * refusal once, whatever item was offered, no stock reply that names the item
 * or the typed word, and the quest openings the golden path never meets.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Game, GameController } from '@/engine'
import { Act1 } from '../act1/Act1'
import { narrationKey } from './narrationKey'
import { newQuestBlocks, type ScriptLine } from './narrationScript'

/** Reads a JSON file of the repository relative to `web/`. */
function readJson<T>(path: string): T {
  return JSON.parse(
    readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8'),
  ) as T
}

describe('Act I stock replies in the script (rq-bio)', () => {
  const script = readJson<ScriptLine[]>('tts/act1/script.json')

  it('holds each give refusal once, whatever item was offered', () => {
    for (const opening of [
      'Tilda looks it over',
      'The priest shakes his head and',
      'The deer sniffs at it',
      'Grandmother turns it over',
      'Mira regards it',
      'Borin gives it a glance',
      'The fisherman eyes it',
      'The merchant weighs it',
      'Patches sniffs at your offering',
    ]) {
      expect(
        script.filter((line) => line.text.startsWith(opening)),
        opening,
      ).toHaveLength(1)
    }
  })

  it('no longer holds a stock reply that names the item or the typed word', () => {
    const echoes = script.filter((line) =>
      /doesn't seem interested in the|to sell right now|You don't see any|looks at the (bread|faded|rusty)|examines the|curiously but/.test(
        line.text,
      ),
    )
    expect(echoes).toEqual([])
  })
})

describe('Act I quest openings in the script (rq-fixl)', () => {
  it('holds the card of the cat quest as gained from the notice board', () => {
    const script = readJson<ScriptLine[]>('tts/act1/script.json')
    const game = new Game([new Act1()])
    game.state.currentRoom = game.state.allRooms.VillageSquare
    const controller = new GameController(game)
    controller.advanceToRunning()

    controller.takeTurn('examine notice')
    const card = controller.settleQuests().activated.flatMap(newQuestBlocks)

    expect(card.at(-1)?.markup).toContain('The notice on the village board')
    const ids = new Set(script.map((line) => line.id))
    expect(
      card.filter(
        (block) => !ids.has(narrationKey(block.speaker, block.markup)),
      ),
    ).toEqual([])
  })
})
