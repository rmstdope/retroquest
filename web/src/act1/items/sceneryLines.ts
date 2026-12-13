/**
 * The things Act I's room descriptions name that can be examined: for each
 * room, the chips it shows, the words that answer to them and the line
 * examine reads, in the order the chips appear. Lines that follow the story
 * read the game state when they are examined, so a load never needs to
 * refresh them. The table is code, not saved state: a saved `Scenery` keeps
 * its key and chip label, and takes the rest from here.
 */
import { clue, writing, type GameState, type Item } from '@/engine'
import {
  FLAG_COOP_KEY_FELL,
  FLAG_PATCHES_FOUND,
  FLAG_PATCHES_RETURNED,
  FLAG_RUSTY_HOE_FIRST_COIN_FOUND,
  FLAG_VEGETABLE_FIELD_WATERED,
  MOMENT_LORE_MARK,
} from '../Act1StoryFlags'
import { Candle } from './Candle'
import { DullKnife } from './DullKnife'
import { FishingRod } from './FishingRod'
import { Key } from './Key'
import { Lantern } from './Lantern'
import { Locket } from './Locket'
import { Matches } from './Matches'
import { Mechanism } from './Mechanism'
import { Shopkeeper } from '../characters/Shopkeeper'
import { AbandonedShed } from '../rooms/AbandonedShed'
import { GeneralStore } from '../rooms/GeneralStore'
import { RustyTrowel } from './RustyTrowel'
import { RustySaw } from './RustySaw'
import { SharpKnife } from './SharpKnife'

/** The key of the Vegetable Field's crops, which revive answers. */
export const VEGETABLE_FIELD_CROPS_KEY = 'VegetableField.crops'

/** When a chip first shows, if not from the first visit. */
export type SceneryAppearance = 'open' | 'cut'

/** One examinable thing: its chip label, typed words and examine line. */
export interface SceneryDef {
  /** The unique id a saved `Scenery` keeps, `<Room>.<thing>`. */
  key: string
  /** The chip label, which is also a typed word. */
  name: string
  /** The other typed words. */
  aliases: string[]
  /** The line examine reads now. */
  line: (gameState: GameState) => string
  /** `open` once the shed door is unlocked, `cut` once the vines are cut. */
  appears?: SceneryAppearance
  /**
   * What the thing says when `item` is used with it, for the near misses at
   * a puzzle; '' (or no function) leaves the generic refusal.
   */
  useFrom?: (gameState: GameState, item: Item) => string
  /** What the thing says when it is used on its own; no function leaves the generic refusal. */
  use?: (gameState: GameState) => string
}

/** A thing whose line never changes. */
function plain(
  key: string,
  name: string,
  aliases: string[],
  text: string,
  appears?: SceneryAppearance,
): SceneryDef {
  return { key, name, aliases, line: () => text, appears }
}

/** A thing whose line follows the game state when it is examined. */
function staged(
  key: string,
  name: string,
  aliases: string[],
  line: (gameState: GameState) => string,
  useFrom?: (gameState: GameState, item: Item) => string,
): SceneryDef {
  return { key, name, aliases, line, useFrom }
}

/** Whether the shed's door has been unlocked. */
function shedOpen(gameState: GameState): boolean {
  const shed = gameState.allRooms.AbandonedShed
  return shed instanceof AbandonedShed && !shed.locked
}

/** Whether Hemlock still has his one rope. */
function ropeOnShelf(gameState: GameState): boolean {
  const store = gameState.allRooms.GeneralStore
  return (
    store instanceof GeneralStore &&
    store.characters.some(
      (character) => character instanceof Shopkeeper && !character.ropeGone(),
    )
  )
}

/** Whether the key has fallen from the coop's rafter. */
function keyFell(gameState: GameState): boolean {
  return (
    gameState.getStoryFlag(FLAG_COOP_KEY_FELL) ||
    gameState.currentRoom.items.some((item) => item instanceof Key) ||
    gameState.inventory.some((item) => item instanceof Key) ||
    shedOpen(gameState)
  )
}

/**
 * A tool or blade raised at the coop's rafter falls short, and the hens it
 * scatters fly higher than Elior can reach; the lantern shows the glint but
 * reaches no further. The bread's commotion is the way.
 */
function rafterUseFrom(gameState: GameState, item: Item): string {
  const reach =
    item instanceof RustyTrowel ||
    item instanceof RustySaw ||
    item instanceof DullKnife ||
    item instanceof SharpKnife
  const lantern = item instanceof Lantern
  if (!reach && !lantern) return ''
  if (keyFell(gameState)) {
    return '[failure]Only dust and a few feathers on the rafter now.[/failure]'
  }
  if (lantern) {
    return clue(
      'Held high, the lantern shows a glint on the rafter, still well out of ' +
        'your reach. Only the hens, startled into the air, ever get up that high.',
    )
  }
  return clue(
    'Even at full stretch it falls well short of the rafter. ' +
      'The hens scatter from the swing, and their wings go higher than ' +
      'your arm does.',
  )
}

/**
 * The lantern's light does not reach the chapel's dark corner, and a match
 * gutters out before it shows anything: the corner waits for a light of its
 * own (the altar candle).
 */
function darkCornerUseFrom(gameState: GameState, item: Item): string {
  const lantern = item instanceof Lantern
  if (!lantern && !(item instanceof Matches)) return ''
  if (candleLit(gameState)) {
    return '[failure]The candle already lights the corner by the altar.[/failure]'
  }
  if (!lantern) {
    return clue(
      'A match flares at the corner and gutters out before the dark gives ' +
        'anything back. It wants a light that stays.',
    )
  }
  return clue(
    "The lantern's light goes into the corner and does not come out again. " +
      'The corner keeps its dark, as if it were waiting for a light of its ' +
      'own.',
  )
}

/**
 * Anything tried at the mill's wooden gears meets gears that have not moved
 * in years, which points at the iron mechanism among them.
 */
function gearsUseFrom(gameState: GameState, _item: Item): string {
  if (mechanismJammed(gameState)) {
    return (
      '[failure]The gears are still, and the iron thing among them is ' +
      'jammed fast.[/failure]'
    )
  }
  return clue(
    'These wooden gears have not moved in years. ' +
      'The turning is in the iron thing among them.',
  )
}

/** Whether the room the player is in holds a lit candle. */
function candleLit(gameState: GameState): boolean {
  return gameState.currentRoom.items.some(
    (item) => item instanceof Candle && item.isLit,
  )
}

/** Whether the room the player is in still holds the locket. */
function locketHere(gameState: GameState): boolean {
  return gameState.currentRoom.items.some((item) => item instanceof Locket)
}

/** Whether the stranger's mechanism in this room is jammed. */
function mechanismJammed(gameState: GameState): boolean {
  return gameState.currentRoom.items.some(
    (item) => item instanceof Mechanism && item.repaired,
  )
}

/** Whether `light` has lifted the glade's darkness. */
function gladeLit(gameState: GameState): boolean {
  const room = gameState.currentRoom
  return 'lightSpellCast' in room && room.lightSpellCast === true
}

/** The trowel used with the field's earth digs for the coin. */
function earthUseFrom(gameState: GameState, item: Item): string {
  return item instanceof RustyTrowel ? item.dig(gameState) : ''
}

/** The trowel stays out of the crops' roots. */
function cropsUseFrom(_gameState: GameState, item: Item): string {
  if (!(item instanceof RustyTrowel)) return ''
  return clue(
    'The roots are all that is holding the rows up. ' +
      'You keep the blade out of them.',
  )
}

/** The field's earth: watered, or dry with a glint until the coin is dug up. */
function earthLine(gameState: GameState): string {
  if (gameState.getStoryFlag(FLAG_VEGETABLE_FIELD_WATERED)) {
    return (
      'The earth is dark and gives under your boot. ' +
      'Water still shines in the furrows.'
    )
  }
  const dry = 'The earth is cracked into plates. It is dry a finger deep.'
  return gameState.getStoryFlag(FLAG_RUSTY_HOE_FIRST_COIN_FOUND)
    ? dry
    : `${dry} In one crack, something small catches the light.`
}

/**
 * The rod used with the reeds fishes the river, where the fisherman says
 * the fish hide.
 */
function reedsUseFrom(gameState: GameState, item: Item): string {
  return item instanceof FishingRod ? item.use(gameState) : ''
}

/** The refrain carved on the glade's stone, word for word. */
const REFRAIN = 'Power follows purpose; purpose follows truth.'

/** Every room's examinable things, by the room's key in the act. */
export const SCENERY_BY_ROOM: Record<string, SceneryDef[]> = {
  EliorsCottage: [
    plain(
      'EliorsCottage.table',
      'table',
      [],
      'A sturdy table, scrubbed pale. ' +
        'There are knife marks at one end, where the bread is always cut.',
    ),
    plain(
      'EliorsCottage.shelves',
      'shelves',
      ['trinkets'],
      'Trinkets crowd the shelves: a chipped cup, a carved bird, ' +
        'a shell from a sea you have never seen. ' +
        'Grandmother dusts around them and never moves them.',
    ),
    plain(
      'EliorsCottage.books',
      'books',
      [],
      'Old books with soft, cracked spines, most of them almanacs. ' +
        'They have been read more than they have been dusted.',
    ),
  ],
  VegetableField: [
    staged(
      VEGETABLE_FIELD_CROPS_KEY,
      'crops',
      ['rows', 'leaves'],
      (gs) =>
        gs.getStoryFlag(FLAG_VEGETABLE_FIELD_WATERED)
          ? 'Young leaves, green and cool, stand up from the rows. ' +
            'The stalks bend in the breeze and come back.'
          : 'The leaves curl brown at the edges and break when you touch them. ' +
            'The stalks are still standing.',
      cropsUseFrom,
    ),
    staged(
      'VegetableField.earth',
      'earth',
      ['soil', 'ground'],
      earthLine,
      earthUseFrom,
    ),
  ],
  ChickenCoop: [
    plain(
      'ChickenCoop.coop',
      'coop',
      ['planks'],
      'The planks have been patched with whatever came to hand: ' +
        'a cupboard door, part of a cart.',
    ),
    plain(
      'ChickenCoop.nests',
      'nests',
      ['straw'],
      'Straw nests in a row along the wall, ' +
        'each pressed into the shape of the hen that keeps it.',
    ),
    staged(
      'ChickenCoop.rafter',
      'rafter',
      [],
      (gs) =>
        keyFell(gs)
          ? 'Only dust and a few feathers on the rafter now.'
          : 'The rafter is high and dusty. ' +
            'Something on it catches the light, out of your reach.',
      rafterUseFrom,
    ),
  ],
  VillageSquare: [
    plain(
      'VillageSquare.fountain',
      'fountain',
      ['basin'],
      'Water trickles down the stone tiers into the basin. ' +
        'The rim is worn smooth where people sit, ' +
        'but no one is sitting there today.',
    ),
    plain(
      'VillageSquare.cobblestones',
      'cobblestones',
      ['cobbles'],
      'Old cobbles, rounded by feet and cartwheels. ' +
        'A few have been lifted and never put back.',
    ),
    plain(
      'VillageSquare.noticeBoard',
      'notice board',
      ['board'],
      'Notices pinned over notices, most too faded to read. ' +
        'The newest is about a lost cat.',
    ),
    plain(
      'VillageSquare.marketStalls',
      'market stalls',
      ['stalls', 'market'],
      'Bread, cheese, onions, all laid out under the awnings. ' +
        'The stallholders weigh and wrap and say only the price.',
    ),
  ],
  MirasHut: [
    plain(
      'MirasHut.bundles',
      'bundles',
      ['lavender', 'sage', 'roots', 'rafters'],
      'Lavender, sage and roots hang drying in bundles, ' +
        'each tied with the same green thread.',
    ),
    plain(
      'MirasHut.bottles',
      'bottles',
      ['shelves'],
      "Every bottle is labelled in Mira's small, upright hand. " +
        'Some of the labels are older than you are.',
    ),
  ],
  BlacksmithsForge: [
    plain(
      'BlacksmithsForge.coals',
      'fire',
      ['hearth', 'logs'],
      'Logs burn on a bed of red embers. ' +
        'Borin feeds them without looking.',
    ),
    plain(
      'BlacksmithsForge.anvil',
      'anvil',
      [],
      'The anvil is bright on top and black everywhere else. ' +
        'It rings for a long time after each blow.',
    ),
    plain(
      'BlacksmithsForge.hinges',
      'tools',
      ['tongs', 'walls'],
      'Tongs and a coil of rope hang on the walls, ' +
        "each where Borin's hand expects it to be.",
    ),
    plain(
      'BlacksmithsForge.hammer',
      'hammer',
      [],
      "Borin's hammer. The handle is dark where his hand goes.",
    ),
  ],
  GeneralStore: [
    staged(
      'GeneralStore.trinkets',
      'trinkets',
      ['shelves'],
      (gs) =>
        (ropeOnShelf(gs)
          ? 'Between the rope and the apples sit trinkets '
          : 'Beside the apples sit trinkets ') +
        'nobody has bought in years: ' +
        'a brass bell, a doll with one shoe, a tin of buttons.',
    ),
    plain(
      'GeneralStore.jars',
      'jars',
      [],
      'Jars of nails, buttons and boiled sweets, every lid dusted.',
    ),
    staged('GeneralStore.counter', 'counter', [], (gs) =>
      gs.getStoryFlag(FLAG_PATCHES_RETURNED)
        ? 'Patches sleeps on her folded blanket at the end of the counter. ' +
          'One ear turns toward you.'
        : 'The counter is worn into a dip where things are set down. ' +
          'A folded blanket lies at one end, with cat hair on it.',
    ),
  ],
  TheDream: [
    plain(
      'TheDream.shadows',
      'shadows',
      [],
      'They drift past like smoke, and your hand goes through them. ' +
        'The tall figure does not drift with them.',
    ),
    plain(
      'TheDream.man',
      'man',
      [],
      'His hood hides his face. He holds the child carefully, ' +
        'as if it might wake.',
    ),
    plain(
      'TheDream.child',
      'child',
      [],
      'Small enough to hold against a shoulder. ' +
        'It is asleep, and it does not cry.',
    ),
  ],
  VillageWell: [
    plain(
      'VillageWell.moss',
      'moss',
      ['stones'],
      'Moss grows thick on the north side of the stones, ' +
        'where the sun never reaches.',
    ),
  ],
  AbandonedShed: [
    plain(
      'AbandonedShed.boards',
      'boards',
      [],
      'Grey boards, warped and grimy, ' +
        'and nailed so close that hardly a crack shows between them.',
    ),
    plain(
      'AbandonedShed.workbench',
      'workbench',
      ['bench'],
      'A long workbench, its top cut and scorched by years of work. ' +
        'Pegs above it still hold the shapes of tools in the dust.',
      'open',
    ),
    {
      ...staged('AbandonedShed.crates', 'crates', [], (gs) =>
        gs.getStoryFlag(FLAG_PATCHES_FOUND)
          ? 'Broken crates, stacked any way, ' +
            'and a hollow in the dust behind them just the size of a cat.'
          : 'Broken crates, stacked any way. ' +
            'Something small shifts behind them, and goes still.',
      ),
      appears: 'open',
    },
    plain(
      'AbandonedShed.tools',
      'tools',
      [],
      'Rusty tools, laid in careful rows long ago and scattered since.',
      'open',
    ),
    plain(
      'AbandonedShed.shelves',
      'shelves',
      [],
      'Dusty shelves above the workbench: ' +
        'jars of screws, a coil of wire, a candle stub.',
      'open',
    ),
  ],
  OldMill: [
    plain(
      'OldMill.sails',
      'sails',
      [],
      'The sails turn slowly. One is torn, and it slaps on every turn.',
    ),
    staged(
      'OldMill.gears',
      'gears',
      ['cobwebs'],
      (gs) =>
        mechanismJammed(gs)
          ? 'Wooden gears, furred with dust. ' +
            'The shaft from the sails turns above them and never meets them. ' +
            'The mill is quiet now.'
          : 'Wooden gears, furred with dust and cobwebs. ' +
            'The shaft from the sails turns above them and never meets them, ' +
            "and they don't move; the whirring comes from the iron thing among them.",
      gearsUseFrom,
    ),
    plain(
      'OldMill.millstone',
      'millstone',
      [],
      "The millstone is so heavy you can't think how it was brought here. " +
        'It has not turned in a long time.',
    ),
  ],
  Riverbank: [
    {
      ...plain(
        'Riverbank.reeds',
        'reeds',
        [],
        "Tall reeds lean with the current. A heron's tracks run through the mud between them.",
      ),
      useFrom: reedsUseFrom,
    },
    plain(
      'Riverbank.crate',
      'crate',
      [],
      "The fisherman's crate, turned upside down. " +
        'He has sat on it so long it has his shape.',
    ),
    plain(
      'Riverbank.bend',
      'bend',
      [],
      'The river slows at the bend and runs deep and dark under the far bank.',
    ),
  ],
  ForestPath: [
    plain(
      'ForestPath.trees',
      'trees',
      ['canopy', 'branches'],
      'Pines and old birches, their branches meeting overhead. ' +
        'The light comes down in pieces.',
    ),
    plain(
      'ForestPath.moss',
      'moss',
      ['ground', 'leaves'],
      "Soft moss over the roots, and last autumn's leaves.",
    ),
    plain(
      'ForestPath.birds',
      'birds',
      [],
      'Small brown birds. They move off ahead of you, branch by branch.',
    ),
    plain(
      'ForestPath.alcove',
      'alcove',
      [],
      'A small hollow beside the path, once hidden by the vines.',
      'cut',
    ),
    plain(
      'ForestPath.cutVines',
      'vines',
      ['cut vines'],
      'The cut vines lie in a heap at the mouth of the alcove, thorns and all.',
      'cut',
    ),
  ],
  HiddenGlade: [
    staged(
      'HiddenGlade.mossyStone',
      'mossy stone',
      ['stone', 'inscription'],
      (gs) =>
        gladeLit(gs)
          ? 'The runes stand out clear on the mossy stone. ' +
            'Beneath them, in a plainer hand:' +
            writing(REFRAIN)
          : 'A waist-high stone, furred with moss. ' +
            "Writing is cut into it, but the shadow lies so deep you can't make out a letter.",
      (gs, item) => {
        if (!(item instanceof Lantern)) return ''
        if (gladeLit(gs)) {
          return (
            '[failure]The runes stand out clear in the sunlight; the ' +
            'lantern adds nothing to them.[/failure]'
          )
        }
        return clue(
          'The lantern lights the moss and not a letter beneath it. ' +
            'This shadow lies over the whole glade, and a flame held close ' +
            'does not lift it.',
        )
      },
    ),
    plain(
      'HiddenGlade.brambles',
      'brambles',
      [],
      'The brambles grow thick around the edge of the clearing.',
    ),
    staged('HiddenGlade.grass', 'grass', [], (gs) =>
      gladeLit(gs)
        ? 'Tall grass stirs in the breeze.'
        : 'The grass is grey and still, though there is a breeze above the branches.',
    ),
  ],
  VillageChapel: [
    plain(
      'VillageChapel.altar',
      'altar',
      [],
      'A plain stone altar under a white cloth, darned at one corner. ' +
        'The priest keeps it very straight.',
    ),
    {
      ...plain(
        'VillageChapel.bellRope',
        'bell rope',
        [],
        'The rope is old and soft with handling. ' +
          'It hangs straight down from a hole in the ceiling, ' +
          'and nobody is touching it.',
      ),
      use: () =>
        clue(
          'The rope is soft in your hand, and you let it go. ' +
            "The bell is the priest's to ring.",
        ),
    },
    staged(
      'VillageChapel.mark',
      'mark over the door',
      ['mark', 'shape', 'carving'],
      (gameState) => {
        gameState.recordMoment(MOMENT_LORE_MARK)
        return (
          'A tree under two moons, cut into the stone over the door. ' +
          'The weather has worn it almost smooth. ' +
          'The lower moon is cut shallower than the upper, like a moon seen ' +
          'in water.'
        )
      },
    ),
    plain(
      'VillageChapel.pews',
      'pews',
      [],
      'Worn wooden pews, the ends polished pale by hands. ' +
        'The front one has a cushion; the rest do not.',
    ),
    staged(
      'VillageChapel.darkCorner',
      'dark corner',
      ['corner'],
      (gs) => {
        if (!candleLit(gs)) {
          return 'The corner by the altar is so dark that your eyes slide off it.'
        }
        return locketHere(gs)
          ? 'In the candlelight it is only a corner: old stone, a gap low in the ' +
              'wall, and a small silver locket lying on the floor.'
          : 'In the candlelight it is only a corner: old stone, and a gap low in the wall.'
      },
      darkCornerUseFrom,
    ),
  ],
  RoadToGreendale: [
    plain(
      'RoadToGreendale.oaks',
      'oaks',
      ['trees'],
      'Old oaks, their branches meeting over the road. ' +
        'Their roots have lifted its edges.',
    ),
    plain(
      'RoadToGreendale.cart',
      'cart',
      [],
      "The merchant's cart, its canvas patched and roped down. " +
        'There is not much under it now.',
    ),
    plain(
      'RoadToGreendale.mare',
      'mare',
      ['horse'],
      'A thin grey mare. ' +
        'She grazes with one hind hoof lifted: the one without a shoe.',
    ),
  ],
}

/** Every definition by key. */
export const SCENERY_BY_KEY: Record<string, SceneryDef> = Object.fromEntries(
  Object.values(SCENERY_BY_ROOM)
    .flat()
    .map((def) => [def.key, def]),
)
