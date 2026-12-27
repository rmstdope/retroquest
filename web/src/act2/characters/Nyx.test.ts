import { describe, it, expect } from 'vitest'
import { Game } from '@/engine'
import { Act2 } from '../Act2'
import { Nyx } from './Nyx'
import {
  FLAG_NYX_TRIALS_PASSED,
  FLAG_WREN_FLOWER_GIVEN,
  FLAG_MARCUS_TOLD_TRUTH,
  FLAG_BRENN_FORGIVEN,
} from '../Act2StoryFlags'
import { characterName } from '@/engine'
import { expectMarkupWellFormed } from '@/testing/gameHelpers'

const ELIOR = characterName('Elior')
const REFRAIN =
  'Then her voice softens, as if she is repeating something she was told ' +
  `long ago. [dialogue]Remember the old words, ${ELIOR}: Power follows ` +
  'purpose; purpose follows truth.[/dialogue]'
const KNIGHT =
  '[dialogue]This lets you see what is coming. Do not look at it alone; ' +
  'take it to your knight.[/dialogue]'
const GIFTS =
  '\nYou have learned [spell_name]Prophetic Vision[/spell_name].\n' +
  "[success]You receive [item_name]Nyx's Token[/item_name] and a " +
  '[item_name]forest heart crystal[/item_name].[/success]'
const RECOGNITION =
  'The words from the stone in the glade. You read them aloud there and ' +
  'did not know what they meant. You still do not, quite.'

const LATER =
  `${characterName('Nyx')} is already half leaves again. ` +
  `[dialogue]Go home the long way, ${ELIOR}. Look before you step.[/dialogue]`

describe('Nyx', () => {
  it('is a plain witness on the first meeting', () => {
    const game = new Game([new Act2()])

    const answer = new Nyx().talkTo(game.state)

    expect(answer).toContain(
      'The light over the altar folds into a woman no taller than you, ' +
        'barefoot, leaves caught in her hair. She looks at you the way you ' +
        'look at a road you have walked before.',
    )
    expect(answer).toContain(
      '[character_name]nyx[/character_name]\n' +
        `[dialogue]${ELIOR}. My deer sat with you in the glade at Willowbrook, before any ` +
        'of this. It said you were still. Few are. ' +
        'You gave the tree your acorn instead of keeping it. You ' +
        'answered the nymphs without bargaining. You brought me the three ' +
        'charms. The forest saw the road you took. It will keep watching. ' +
        'That is enough.[/dialogue]',
    )
    expect(answer).toContain(
      'She touches your forehead. Something settles behind your eyes, like ' +
        'a word you had forgotten coming back. She puts two things in your ' +
        'hands.',
    )
    expect(answer.indexOf(GIFTS)).toBeGreaterThan(
      answer.indexOf('She puts two things in your hands.'),
    )
    expect(answer).not.toMatch(/storm|village|You have received/)
    expect(answer).not.toMatch(/ancient|wisdom|millennia|ethereal/i)
  })

  it('describes her plainly', () => {
    expect(new Nyx().description).toBe(
      'A woman no taller than you, barefoot, with leaves caught in her ' +
        'hair. The moss is greener where she has stood.',
    )
  })

  it('ends the first talk with the knight, the refrain and the recognition line', () => {
    const game = new Game([new Act2()])

    const answer = new Nyx().talkTo(game.state)

    expect(answer.startsWith('[success]')).toBe(false)
    expect(
      answer.endsWith(
        GIFTS + '\n\n' + KNIGHT + '\n\n' + REFRAIN + '\n\n' + RECOGNITION,
      ),
    ).toBe(true)
    expectMarkupWellFormed(answer)
  })

  it('answers later talks with the unchanged farewell', () => {
    const game = new Game([new Act2()])
    const nyx = new Nyx()
    nyx.talkTo(game.state)

    const answer = nyx.talkTo(game.state)

    expect(answer).toContain(LATER)
    expect(answer).not.toContain('Power follows')
  })

  it('gives a save that already met Nyx only the farewell', () => {
    const game = new Game([new Act2()])
    game.state.setStoryFlag(FLAG_NYX_TRIALS_PASSED, true)

    const answer = new Nyx().talkTo(game.state)

    expect(answer).toContain(LATER)
    expect(answer).not.toContain('Power follows')
  })

  describe('names the optional kindnesses taken', () => {
    const WREN = `You gave ${characterName('Wren')} your flower from the mountain, and she held it up to the window.`
    const MARCUS = `You told ${characterName('Marcus')} the truth about his daughter when a kinder lie was easier.`
    const BRENN = `You spoke for ${characterName('Brenn')} when ${characterName('Thorne')} would not.`
    const NONE = 'The forest saw the road you took. It will keep watching.'
    const CHARMS = 'You brought me the three charms. '

    /** Talk to Nyx once with the given kindness flags set. */
    function firstTalk(flags: string[]): string {
      const game = new Game([new Act2()])
      for (const flag of flags) game.state.setStoryFlag(flag, true)
      return new Nyx().talkTo(game.state)
    }

    it('says one neutral sentence when none were taken', () => {
      const answer = firstTalk([])
      expect(answer).toContain(CHARMS + NONE + ' That is enough.')
      expect(answer).not.toContain('No one asked')
      expectMarkupWellFormed(answer)
    })

    it.each([
      [FLAG_WREN_FLOWER_GIVEN, WREN],
      [FLAG_MARCUS_TOLD_TRUTH, MARCUS],
      [FLAG_BRENN_FORGIVEN, BRENN],
    ])(
      'names a single kindness (%s) with the singular lead-in',
      (flag, line) => {
        const answer = firstTalk([flag])
        expect(answer).toContain(
          CHARMS + 'No one asked this of you. ' + line + ' That is enough.',
        )
        expect(answer).not.toContain(NONE)
        expectMarkupWellFormed(answer)
      },
    )

    it.each([
      [
        [FLAG_BRENN_FORGIVEN, FLAG_WREN_FLOWER_GIVEN],
        [WREN, BRENN],
      ],
      [
        [FLAG_MARCUS_TOLD_TRUTH, FLAG_WREN_FLOWER_GIVEN],
        [WREN, MARCUS],
      ],
      [
        [FLAG_BRENN_FORGIVEN, FLAG_MARCUS_TOLD_TRUTH],
        [MARCUS, BRENN],
      ],
    ])('names a pair in the fixed order', (flags, lines) => {
      const answer = firstTalk(flags)
      expect(answer).toContain(
        CHARMS +
          'No one asked these of you. ' +
          lines.join(' ') +
          ' That is enough.',
      )
      expectMarkupWellFormed(answer)
    })

    it('names all three, exactly as agreed', () => {
      const answer = firstTalk([
        FLAG_BRENN_FORGIVEN,
        FLAG_WREN_FLOWER_GIVEN,
        FLAG_MARCUS_TOLD_TRUTH,
      ])
      expect(answer).toContain(
        CHARMS +
          'No one asked these of you. ' +
          [WREN, MARCUS, BRENN].join(' ') +
          ' That is enough.',
      )
      expect(answer).toContain(`${characterName('Wren')} your flower`)
      expectMarkupWellFormed(answer)
    })

    it('never names a kindness taken after the first meeting', () => {
      const game = new Game([new Act2()])
      const nyx = new Nyx()
      nyx.talkTo(game.state)
      game.state.setStoryFlag(FLAG_WREN_FLOWER_GIVEN, true)

      const answer = nyx.talkTo(game.state)

      expect(answer).toContain(LATER)
      expect(answer).not.toContain('flower')
    })

    it('leaves rewards and flags as before', () => {
      const game = new Game([new Act2()])
      game.state.setStoryFlag(FLAG_WREN_FLOWER_GIVEN, true)
      const before = game.state.inventory.length
      new Nyx().talkTo(game.state)
      expect(game.state.getStoryFlag(FLAG_NYX_TRIALS_PASSED)).toBe(true)
      expect(game.state.inventory).toHaveLength(before + 2)
    })
  })
})
