import { describe, it, expect } from 'vitest'
import { Game, findMarkupProblems } from '@/engine'
import { expectDialogueSpeaker } from '@/testing/gameHelpers'
import {
  FLAG_FOUND_RUNE_TOKEN,
  FLAG_KEPT_MOTHERS_RING,
  FLAG_MAP_FAREWELL_PLAYED,
  FLAG_MIRA_NAMED_FOULING_SIGIL,
  FLAG_PATCHES_RETURNED,
  FLAG_PATCHES_STAYED_WITH_GRANDMOTHER,
  FLAG_SHADOWS_OVER_WILLOWBROOK_COMPLETED,
  FLAG_SHOWED_GRANDMOTHER_RING,
} from '../Act1StoryFlags'
import { Act1 } from '../Act1'
import { AncientAmulet } from './AncientAmulet'
import { KnowYourVillageQuest } from '../quests/KnowYourVillage'
import { FishingExpeditionQuest } from '../quests/FishingExpedition'
import { LetThereBeLightQuest } from '../quests/LetThereBeLight'
import { MagnetFishingExpeditionQuest } from '../quests/MagnetFishingExpedition'
import { GameMap } from './GameMap'

function setupGameAtRoad(): {
  act: Act1
  game: Game
  map: GameMap
} {
  const act = new Act1()
  const game = new Game([act])
  const map = new GameMap()
  game.state.currentRoom = act.rooms.RoadToGreendale
  game.state.addItemToInventory(map)
  return { act, game, map }
}

function completeSideQuestsExcept(
  game: Game,
  incompleteQuestName?: string,
): void {
  const sideQuests = [
    ...game.state.nonActivatedQuests,
    ...game.state.activatedQuests,
  ].filter((quest) => !quest.isMain())
  const incompleteQuest = sideQuests.find(
    (quest) => quest.name === incompleteQuestName,
  )

  game.state.completedQuests.push(
    ...sideQuests.filter((quest) => quest !== incompleteQuest),
  )
  game.state.nonActivatedQuests = game.state.nonActivatedQuests.filter(
    (quest) => quest.isMain() || quest === incompleteQuest,
  )
  game.state.activatedQuests = game.state.activatedQuests.filter(
    (quest) => quest.isMain() || quest === incompleteQuest,
  )
}

const LEADS = [
  'Old Man [character_name]Hemlock[/character_name] is still waiting for his cat',
  'the [character_name]fisherman[/character_name] at the river bend still sits with an empty line',
  'the [character_name]priest[/character_name] in the chapel has not had his say',
  'something still glints far down in the village [item_name]well[/item_name]',
  '[character_name]Borin[/character_name] at the forge still has a story about the [room_name]Hidden Glade[/room_name] to tell',
]
const LAST_LEAD = 'a drawer at home still holds something you have not seen'
const WELL_LEAD = LEADS[3]

/** An at-the-road game with the amulet and preparations done. */
function setupReadyExcept(): ReturnType<typeof setupGameAtRoad> {
  const setup = setupGameAtRoad()
  completeSideQuestsExcept(setup.game, 'Preparing for the road')
  setup.game.state.addItemToInventory(new AncientAmulet())
  setup.game.state.completedQuests.push(
    ...setup.game.state.nonActivatedQuests.filter(
      (q) => q.name === 'Preparing for the road',
    ),
  )
  setup.game.state.nonActivatedQuests =
    setup.game.state.nonActivatedQuests.filter((q) => q.isMain())
  return setup
}

describe('GameMap leads at the road', () => {
  it('has a lead for every side quest that is not always begun by the road', () => {
    const alwaysBegun = [
      'Hint of magic',
      'Magic for real',
      'Know your village',
      'Preparing for the road',
    ]
    const { game } = setupGameAtRoad()
    const names = game.state.nonActivatedQuests
      .filter((q) => !q.isMain() && !alwaysBegun.includes(q.name))
      .map((q) => q.name)
    game.state.nonActivatedQuests = game.state.nonActivatedQuests.filter((q) =>
      names.includes(q.name),
    )

    const leads = GameMap.unstartedLeads(game.state)
    expect(leads).toHaveLength(names.length)
    game.state.nonActivatedQuests.forEach((quest, i) => {
      expect(leads[i].isFor(quest)).toBe(true)
    })
    expect(GameMap.hasBegunOpenTask(game.state)).toBe(false)
  })

  it('tells a never-started quest by its class, whatever it is called', () => {
    const { game } = setupReadyExcept()
    const renamed = new FishingExpeditionQuest()
    renamed.name = 'Gone fishing'
    game.state.nonActivatedQuests.push(renamed)

    const leads = GameMap.unstartedLeads(game.state)
    expect(leads).toHaveLength(1)
    expect(leads[0].isFor(renamed)).toBe(true)
    expect(GameMap.hasBegunOpenTask(game.state)).toBe(false)
  })

  it('still holds the road for a never-started quest with no lead', () => {
    const { game, map } = setupReadyExcept()
    game.state.nonActivatedQuests.push(new KnowYourVillageQuest())

    expect(map.use(game.state)).toContain(
      'unfinished: the tasks you began in the village.',
    )
  })

  it('leads to a never-started task instead of calling it begun', () => {
    const { game, map } = setupReadyExcept()
    game.state.nonActivatedQuests.push(new MagnetFishingExpeditionQuest())

    expect(map.use(game.state)).toContain(`unfinished: ${WELL_LEAD}.`)
  })

  it('says begun tasks first, then every lead, in one sentence', () => {
    const { game, map } = setupReadyExcept()
    game.state.nonActivatedQuests.push(
      new FishingExpeditionQuest(),
      new MagnetFishingExpeditionQuest(),
    )
    game.state.activatedQuests.push(new LetThereBeLightQuest())

    expect(map.use(game.state)).toContain(
      'unfinished: the tasks you began in the village, ' +
        `${LEADS[1]} and ${WELL_LEAD}.`,
    )
  })

  it('names the unvisited place nearest the road when only places are left', () => {
    const { game, map } = setupReadyExcept()
    game.state.activatedQuests.push(new KnowYourVillageQuest())
    for (const room of Object.values(game.state.allRooms)) {
      if (room.name !== 'Chicken Coop' && room.name !== 'Village Chapel')
        game.state.markVisited(room)
    }

    expect(map.use(game.state)).toContain(
      'unfinished: the [room_name]Village Chapel[/room_name], ' +
        'where you have not been in a long while.',
    )
  })

  it('never names an unknown place in the refusal', () => {
    const { game, map } = setupReadyExcept()
    game.state.activatedQuests.push(new KnowYourVillageQuest())
    for (const room of Object.values(game.state.allRooms)) {
      if (room.name !== 'Hidden Glade' && room.name !== 'Forest Path')
        game.state.markVisited(room)
    }
    const text = map.use(game.state)
    expect(text).toContain('[room_name]Forest Path[/room_name]')
    expect(text).not.toContain('Hidden Glade')
  })

  it('keeps the old clause when another begun task is open beside the places', () => {
    const { game, map } = setupReadyExcept()
    game.state.activatedQuests.push(
      new KnowYourVillageQuest(),
      new LetThereBeLightQuest(),
    )

    expect(map.use(game.state)).toContain(
      'unfinished: the tasks you began in the village.',
    )
  })

  it('reads as before when only begun tasks are open', () => {
    const { game, map } = setupReadyExcept()
    game.state.activatedQuests.push(new LetThereBeLightQuest())

    expect(map.use(game.state)).toContain(
      'unfinished: the tasks you began in the village.',
    )
  })

  it('keeps the amulet first', () => {
    const { game, map } = setupGameAtRoad()
    completeSideQuestsExcept(game, 'Magnet fishing expedition')

    expect(map.use(game.state)).toContain(
      'unfinished: the amulet Mira still keeps for you ' + `and ${WELL_LEAD}.`,
    )
  })
})

describe('GameMap act completion', () => {
  it('does not complete the act without the ancient amulet', () => {
    const { act, game, map } = setupGameAtRoad()
    completeSideQuestsExcept(game)

    const response = map.use(game.state)

    expect(response).toContain('[failure]')
    expect(act.isCompleted(game.state)).toBe(false)
  })

  it('names what is unfinished as things, never as orders, with all three missing', () => {
    const { game, map } = setupGameAtRoad()

    const response = map.use(game.state)

    expect(response).toContain(
      'The hidden road will not show itself while something here is ' +
        'unfinished: the amulet Mira still keeps for you, your preparations ' +
        `for the road, the tasks you began in the village, ${LEADS.join(', ')} and ${LAST_LEAD}.`,
    )
    expect(response).not.toMatch(/receive|You must|You need/)
  })

  it('requires the Preparing for the road quest to be complete', () => {
    const { act, game, map } = setupGameAtRoad()
    completeSideQuestsExcept(game, 'Preparing for the road')
    game.state.addItemToInventory(new AncientAmulet())

    const response = map.use(game.state)

    expect(response).toContain('[failure]')
    expect(act.isCompleted(game.state)).toBe(false)
  })

  it('requires every other side quest to be complete', () => {
    const { act, game, map } = setupGameAtRoad()
    completeSideQuestsExcept(game, 'The faded photograph')
    game.state.addItemToInventory(new AncientAmulet())

    const response = map.use(game.state)

    expect(response).toContain('[failure]')
    expect(act.isCompleted(game.state)).toBe(false)
  })

  it('requires Mira to have read the rune token from the well (rq-7g9c)', () => {
    const { act, game, map } = setupGameAtRoad()
    completeSideQuestsExcept(game)
    game.state.addItemToInventory(new AncientAmulet())
    game.state.setStoryFlag(FLAG_FOUND_RUNE_TOKEN, true)

    expect(map.use(game.state)).toContain(
      'while something here is unfinished: the rune token Mira has not yet seen.',
    )
    expect(act.isCompleted(game.state)).toBe(false)

    game.state.setStoryFlag(FLAG_MIRA_NAMED_FOULING_SIGIL, true)
    map.use(game.state)
    expect(act.isCompleted(game.state)).toBe(true)
  })

  it('completes the act after the amulet and all side quests are secured', () => {
    const { act, game, map } = setupGameAtRoad()
    completeSideQuestsExcept(game)
    game.state.addItemToInventory(new AncientAmulet())

    map.use(game.state)

    expect(act.isCompleted(game.state)).toBe(true)
  })

  it('leaves the main quest to Quest.complete (rq-iaqm.1)', () => {
    const { game, map } = setupGameAtRoad()
    completeSideQuestsExcept(game)
    game.state.addItemToInventory(new AncientAmulet())

    map.use(game.state)

    expect(game.state.getStoryFlag(FLAG_MAP_FAREWELL_PLAYED)).toBe(true)
    expect(
      game.state.getStoryFlag(FLAG_SHADOWS_OVER_WILLOWBROOK_COMPLETED),
    ).toBe(false)
  })
})

describe('GameMap farewell on the Road to Greendale', () => {
  /** The answer to the map once Elior is ready to leave, with `flags` set. */
  function farewell(flags: string[] = []): string {
    const { game, map } = setupGameAtRoad()
    completeSideQuestsExcept(game)
    game.state.addItemToInventory(new AncientAmulet())
    for (const flag of flags) game.state.setStoryFlag(flag, true)
    return map.use(game.state)
  }

  it('lets grandmother see Elior off, rings the bell once, then shows the path', () => {
    const answer = farewell([FLAG_PATCHES_RETURNED])

    expect(findMarkupProblems(answer)).toEqual([])
    expectDialogueSpeaker(answer, 'grandmother')
    expect(answer).toContain("Wear your mother's cloak. She'd want you warm.")
    expect(answer).toContain(
      'the chapel bell rings once, with no hand on the rope.',
    )
    const bell = answer.indexOf('chapel bell rings once')
    expect(bell).toBeGreaterThan(answer.indexOf('Wear your mother'))
    expect(answer.indexOf('hidden path')).toBeGreaterThan(bell)
  })

  it('has grandmother name the parents and warn of the stranger, after the ring and Patches and before the kiss', () => {
    for (const flags of [[FLAG_PATCHES_RETURNED], []]) {
      const answer = farewell(flags)
      const hand = answer.indexOf(
        'Her hand finds the [item_name]amulet[/item_name] at your chest and closes around it.',
      )
      expect(hand).toBeGreaterThan(answer.search(/wedding ring|kept her ring/))
      expect(hand).toBeGreaterThan(answer.indexOf('Wear your mother'))
      expect(answer).toContain(
        "This was theirs, you know. [character_name]Aren[/character_name] and [character_name]Lysa[/character_name]'s.",
      )
      expect(answer).toContain(
        'In all your years, you have never once heard her say their names.',
      )
      expect(answer).toContain(
        'They gave it to [character_name]Mira[/character_name] to keep for you, until you were ready. ' +
          'And someone has come to Willowbrook looking for it. Keep it hidden, child.',
      )
      expect(answer.indexOf('Keep it hidden, child.')).toBeLessThan(
        answer.indexOf('She kisses your brow'),
      )
      expect(findMarkupProblems(answer)).toEqual([])
    }
    expect(
      farewell([FLAG_PATCHES_RETURNED]).indexOf('Her hand finds'),
    ).toBeGreaterThan(
      farewell([FLAG_PATCHES_RETURNED]).indexOf('how you found his'),
    )
  })

  it('ends the map line on hiding the amulet, not on accomplishment', () => {
    const answer = farewell()

    expect(answer).toContain(
      "You tuck your parents' amulet beneath your mother's cloak, and set forth.",
    )
    expect(answer).not.toContain('accomplishment')
  })

  it('has grandmother speak of the traded ring by default', () => {
    const answer = farewell()

    expect(answer).toContain('wedding ring')
    expect(answer).not.toContain('you kept her ring')
  })

  it('has grandmother learn where the ring went when she had been shown it', () => {
    const answer = farewell([FLAG_SHOWED_GRANDMOTHER_RING])

    expect(answer).toContain(
      "So the [character_name]merchant[/character_name] has her ring now. He showed it me in the square. No, don't fret; she'd have given it for your boots in a heartbeat.",
    )
    expect(answer).not.toContain('The [character_name]merchant')
    expect(findMarkupProblems(answer)).toEqual([])
  })

  it('has grandmother see the kept ring for the first time when she was never shown it', () => {
    const answer = farewell([FLAG_KEPT_MOTHERS_RING])

    expect(answer).toContain(
      'Her eyes catch on your hand, closed around something. She opens your fingers, and the ring lies in your palm.',
    )
    expect(answer).toContain("Your mother's.")
    expect(answer).toContain(
      'You tell her where you found it: at the bottom of the well. She looks at it a long moment.',
    )
    expect(answer).toContain('She never took it off. Not once.')
    expect(answer).toContain('She closes your fingers over it again.')
    expect(answer).toContain('Then keep it. Let a little of her go with you.')
    expect(answer).not.toContain('wedding ring')
    expect(answer).not.toContain('you kept her ring')
    expect(answer.indexOf('Wear your mother')).toBeLessThan(
      answer.indexOf('Her eyes catch on your hand'),
    )
    const withPatches = farewell([
      FLAG_KEPT_MOTHERS_RING,
      FLAG_PATCHES_RETURNED,
    ])
    expect(withPatches.indexOf('Then keep it.')).toBeLessThan(
      withPatches.indexOf('how you found his'),
    )
    expect(findMarkupProblems(answer)).toEqual([])
  })

  it('keeps the plain kept-ring line when she was shown it', () => {
    const answer = farewell([
      FLAG_KEPT_MOTHERS_RING,
      FLAG_SHOWED_GRANDMOTHER_RING,
    ])

    expect(answer).toContain('And you kept her ring. Good.')
    expect(answer).not.toContain('Her eyes catch on your hand')
  })

  it('has grandmother speak of the kept ring', () => {
    const answer = farewell([
      FLAG_KEPT_MOTHERS_RING,
      FLAG_SHOWED_GRANDMOTHER_RING,
    ])

    expect(answer).toContain('you kept her ring')
    expect(answer).not.toContain('wedding ring')
  })

  it('has grandmother speak of Patches, wherever she went', () => {
    expect(farewell([FLAG_PATCHES_RETURNED])).toContain(
      'how you found his [character_name]Patches',
    )
    expect(farewell([FLAG_PATCHES_STAYED_WITH_GRANDMOTHER])).toContain(
      'claimed your pillow',
    )
    expect(farewell()).not.toContain('Patches')
  })
})

describe('GameMap road check', () => {
  it('plays the farewell on the road by what the room is, not by its name', () => {
    const { game, map } = setupGameAtRoad()
    completeSideQuestsExcept(game)
    game.state.addItemToInventory(new AncientAmulet())
    game.state.currentRoom.name = 'The Long Lane'

    expect(map.use(game.state)).toContain(
      'the chapel bell rings once, with no hand on the rope.',
    )
  })
})

describe('GameMap readiness reasons (rq-zgbr)', () => {
  it('names what is unfinished, and nothing once the act may end', () => {
    const { game } = setupGameAtRoad()

    expect(GameMap.unfinishedReasons(game.state)).toEqual(
      expect.arrayContaining(['amulet', 'preparations', 'open-task']),
    )

    completeSideQuestsExcept(game)
    game.state.addItemToInventory(new AncientAmulet())
    game.state.setStoryFlag(FLAG_FOUND_RUNE_TOKEN, true)
    expect(GameMap.unfinishedReasons(game.state)).toEqual(['rune-token'])

    game.state.setStoryFlag(FLAG_MIRA_NAMED_FOULING_SIGIL, true)
    expect(GameMap.unfinishedReasons(game.state)).toEqual([])
  })

  it('names an unstarted lead when it alone remains', () => {
    const { game } = setupGameAtRoad()
    completeSideQuestsExcept(game, 'The faded photograph')
    game.state.addItemToInventory(new AncientAmulet())

    expect(GameMap.unfinishedReasons(game.state)).toContain('unstarted-lead')
  })
})
