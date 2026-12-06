import { describe, expect, it } from 'vitest'
import {
  commandEnds,
  ringsMenuButton,
  stepAfter,
  tutorialBlocksKey,
  tutorialGate,
  tutorialRings,
  tutorialWords,
  TUTORIAL_STEPS,
  type TutorialScreen,
} from './tutorial'
import { ringActions } from './pressRing'

const tall: TutorialScreen = {
  wide: false,
  phone: false,
  menu: false,
  map: false,
}
const laptop: TutorialScreen = { ...tall, wide: true }

describe('tutorial: the words', () => {
  it('heads every note "Tutorial · …" in the agreed order', () => {
    expect(
      TUTORIAL_STEPS.map((step) => tutorialWords(step, tall).heading),
    ).toEqual(
      [
        'looking',
        'the place name',
        'talking',
        'quests',
        'taking',
        'moving',
        'saving and settings',
      ].map((what) => `Tutorial · ${what}`),
    )
  })

  it("names the voice's action as its wheel shows it", () => {
    const wheel = ringActions(
      {
        areaId: 'dream-voice',
        label: 'Voice',
        kind: 'character',
        name: 'voice',
      },
      {
        roomItems: [],
        characters: [],
        inventory: [],
        spells: [],
        exits: {},
        wares: [],
        sayWords: [],
      },
    )
    const talk = wheel.find((action) => action.id === 'talk')?.label
    expect(talk).toBe('Talk to')
    expect(tutorialWords('talk', tall).text).toBe(
      `Someone is calling you. Press the voice and choose ${talk}.`,
    )
  })

  it('names the menu for Quests and the Map only where they are inside it', () => {
    expect(tutorialWords('quests', tall).text).toBe(
      'You have a quest. Press Quests to see what you are working on.',
    )
    expect(tutorialWords('quests', laptop).text).toBe(
      'You have a quest. Open the menu at the top and press Quests to see what you are working on.',
    )
    expect(tutorialWords('move', tall).text).toBe(
      'The way out is open. The amber names in the picture are the ways out: press one to go there. The Map shows every place you can go.',
    )
    expect(tutorialWords('move', laptop).text).toBe(
      'The way out is open. The amber names in the picture are the ways out: press one to go there. The Map, in the menu at the top, shows every place you can go.',
    )
  })

  it('leaves the typing sentence out on a phone', () => {
    const plain =
      'Save your game from the menu at the top. Settings are there too.'
    expect(tutorialWords('save', { wide: true, phone: true }).text).toBe(plain)
    expect(tutorialWords('save', laptop).text).toBe(
      `${plain} Anything you can press, you can also type: press F1.`,
    )
  })
})

describe('tutorial: rings and what is open', () => {
  it('leads to Quests through the menu on a laptop', () => {
    expect(tutorialRings('quests', tall)).toEqual(['[data-section="quests"]'])
    expect(tutorialRings('quests', laptop)).toEqual(['[data-button="menu"]'])
    expect(tutorialRings('quests', { ...laptop, menu: true })).toEqual([
      '[data-entry="quests"]',
    ])
  })

  it("rings the voice's dot and name together, not its press area", () => {
    expect(tutorialRings('talk', laptop)).toEqual([
      ['[data-area-mark="dream-voice"]', '[data-area-name="dream-voice"]'],
    ])
  })

  it('rings both ways out and the way to the Map', () => {
    expect(tutorialRings('move', tall)).toEqual([
      '[data-area-name="exit-south"]',
      '[data-area-name="exit-east"]',
      '[data-section="map"]',
    ])
  })

  it('rings nothing inside the menu under the saving note', () => {
    expect(tutorialRings('save', { ...laptop, menu: true })).toEqual([])
    expect(tutorialGate('save', laptop).open).toContain('.lq-dialog-layer')
  })

  it('opens only Examine under the first note and only Talk under the third', () => {
    expect(tutorialGate('look', tall).open).toContain(
      '[data-ring-action="examine"]',
    )
    expect(tutorialGate('look', tall).open).not.toContain(
      '[data-ring-action="talk"]',
    )
    expect(tutorialGate('talk', tall).open).toContain(
      '[data-ring-action="talk"]',
    )
  })
})

describe('tutorial: keys', () => {
  it('lets Q and M count only under their notes', () => {
    expect(tutorialBlocksKey('q', 'quests', laptop)).toBe(false)
    expect(tutorialBlocksKey('m', 'quests', laptop)).toBe(true)
    expect(tutorialBlocksKey('M', 'move', laptop)).toBe(false)
    expect(tutorialBlocksKey('q', 'move', laptop)).toBe(true)
  })

  it('blocks J, B, F2 and F1 under any note, and nothing else', () => {
    for (const key of ['j', 'B', 'F2', 'F1'])
      expect(tutorialBlocksKey(key, 'move', laptop)).toBe(true)
    for (const key of ['n', 'f', ' ', 'Enter'])
      expect(tutorialBlocksKey(key, 'move', laptop)).toBe(false)
  })

  it('keeps only F1 blocked between notes', () => {
    expect(tutorialBlocksKey('F1', null, laptop)).toBe(true)
    expect(tutorialBlocksKey('j', null, laptop)).toBe(false)
  })

  it('lets Escape open the menu only while the menu button is ringed', () => {
    expect(ringsMenuButton('quests', laptop)).toBe(true)
    expect(ringsMenuButton('quests', tall)).toBe(false)
    expect(tutorialBlocksKey('Escape', 'take', laptop)).toBe(true)
    expect(tutorialBlocksKey('Escape', 'save', laptop)).toBe(false)
  })
})

describe('tutorial: what ends a note', () => {
  it('takes the command each note asks for', () => {
    expect(commandEnds('look', 'examine man')).toBe(true)
    expect(commandEnds('look', 'look')).toBe(false)
    expect(commandEnds('place', 'hint')).toBe(true)
    expect(commandEnds('place', 'look at man')).toBe(false)
    expect(commandEnds('talk', 'talk to voice')).toBe(true)
    expect(commandEnds('take', 'take Bread')).toBe(true)
    expect(commandEnds('move', 'go south')).toBe(false)
  })

  it('ends after the saving note', () => {
    expect(stepAfter('take')).toBe('move')
    expect(stepAfter('save')).toBeNull()
  })
})

describe('tutorial: the lessons', () => {
  const items: TutorialScreen = { ...tall, subject: 'item:bread' }
  const spells: TutorialScreen = { ...tall, subject: 'spell:revive' }

  it('says the agreed words', () => {
    expect(tutorialWords('items', tall)).toEqual({
      heading: 'Tutorial · using items',
      text: 'To use something you carry, press it in your Bag and choose Use, or Use with… to use it on something else.',
    })
    expect(tutorialWords('spells', tall)).toEqual({
      heading: 'Tutorial · spells',
      text: 'You have learned a spell. Press the star to see your Spells, then press the spell and choose Cast, or Cast on… to cast it on something.',
    })
  })

  it('rings the thing taken, and the star for a spell', () => {
    expect(tutorialRings('items', items)).toEqual([
      '[data-belt-pic="item:bread"]',
    ])
    expect(tutorialRings('spells', spells)).toEqual([
      '[data-belt-switch="spells"]',
    ])
  })

  it('opens Use and Examine, or Cast and the studs, never the …with and …on', () => {
    const open = tutorialGate('items', items).open
    expect(open).toContain('[data-belt-pic="item:bread"]')
    expect(open).toContain('[data-ring-action="use"]')
    expect(open).toContain('[data-ring-action="examine"]')
    expect(open).not.toContain('[data-belt-switch]')
    const cast = tutorialGate('spells', spells).open
    expect(cast).toContain('[data-belt-switch]')
    expect(cast).toContain('[data-belt-pic="spell:revive"]')
    expect(cast).toContain('[data-ring-action="cast"]')
    for (const list of [open, cast]) {
      expect(list).not.toContain('[data-ring-action="usewith"]')
      expect(list).not.toContain('[data-ring-action="caston"]')
    }
  })

  it("leaves the strap's key working, and is outside the sequence", () => {
    expect(tutorialBlocksKey('b', 'items', laptop)).toBe(false)
    expect(tutorialBlocksKey('b', 'spells', laptop)).toBe(false)
    expect(tutorialBlocksKey('j', 'spells', laptop)).toBe(true)
    expect(stepAfter('items')).toBeNull()
  })
})
