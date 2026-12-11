import type { ImagePatch, PatchContext } from '@/engine'
import { Candle } from './items/Candle'
import { Lantern } from './items/Lantern'
import { Mechanism } from './items/Mechanism'
import { EliorsCottage } from './rooms/EliorsCottage'
import { HiddenGlade } from './rooms/HiddenGlade'
import { Shopkeeper } from './characters/Shopkeeper'
import { Snare } from './items/Snare'
import { Well } from './items/Well'
import { WitheredCarrot } from './items/WitheredCarrot'

/** Whether Elior is in the cottage carrying the lit lantern. */
function carriesLitLanternInCottage(c: PatchContext): boolean {
  return (
    c.state.currentRoom instanceof EliorsCottage &&
    c.state.inventory.some((item) => item instanceof Lantern && item.isLit())
  )
}

/**
 * The declared patches of each room of Act 1, by room key: the small changes
 * the room's picture needs (a thing taken or gone, a thing changed, a way
 * opened), each linked to the named area of the thing it is about. The base
 * picture shows the room as the game starts, so a thing there at the start
 * has a taken or gone patch and a thing that turns up later an appears patch.
 * A room with no small change has no entry.
 */
export const ACT1_ROOM_PATCHES: Record<string, ImagePatch[]> = {
  EliorsCottage: [
    {
      id: 'bread-taken',
      title: 'Bread taken',
      text: 'Remove the bread from the picture.',
      area: 'bread',
      when: 'absent',
    },
    {
      id: 'lantern-lit',
      title: 'Lantern lit',
      text: 'Light the lantern on the table: a small warm flame in the glass.',
      area: 'lantern',
      // Lit while the lit lantern is in the cottage: on the table, or in
      // Elior's hand (the carried patch then lies on top of this one).
      when: (c) => {
        const onTable = c.things.get('lantern')
        return (
          (onTable instanceof Lantern && onTable.isLit()) ||
          carriesLitLanternInCottage(c)
        )
      },
    },
    {
      id: 'lantern-carried',
      title: 'Lantern carried',
      text:
        'Lying on the lit corner: take the lantern off the table, as if ' +
        'Elior had it in her hand; nothing else changes.',
      area: 'lantern',
      over: 'lantern-lit',
      layer: 1,
      // While Elior is in the cottage carrying the lit lantern.
      when: carriesLitLanternInCottage,
    },
    {
      id: 'patches-appears',
      title: 'Patches appears',
      text: 'Add Patches, a small cat with ginger, black and white patchwork fur.',
      area: 'patches',
      when: 'present',
    },
    {
      id: 'faded-photograph-appears',
      title: 'Faded Photograph appears',
      text:
        'Add a small faded photograph lying in an opened drawer, showing two ' +
        'adults.',
      area: 'faded-photograph',
      when: 'present',
    },
  ],
  VegetableField: [
    {
      id: 'rusty-hoe-taken',
      title: 'Rusty Trowel taken',
      text: 'Remove the rusty trowel from the picture.',
      area: 'rusty-hoe',
      when: 'absent',
    },
    {
      id: 'dull-knife-taken',
      title: 'Dull Knife taken',
      text: 'Remove the dull knife from the picture.',
      area: 'dull-knife',
      when: 'absent',
    },
    {
      id: 'withered-carrot-taken',
      title: 'Carrot taken',
      text: 'Remove the carrot from the picture.',
      area: 'withered-carrot',
      when: 'absent',
    },
    {
      id: 'withered-carrot-fresh',
      title: 'Carrot freshened',
      text: 'Make the carrot in the field green and fresh instead of withered.',
      area: 'withered-carrot',
      when: (c) => {
        const carrot = c.things.get('withered-carrot')
        return carrot instanceof WitheredCarrot && carrot.isFresh()
      },
    },
  ],
  ChickenCoop: [
    {
      id: 'egg-taken',
      title: 'Egg taken',
      text: 'Remove the egg from the picture.',
      area: 'egg',
      when: 'absent',
    },
    {
      id: 'feather-taken',
      title: 'Feather taken',
      text: 'Remove the feather from the picture.',
      area: 'feather',
      when: 'absent',
    },
    {
      id: 'key-appears',
      title: 'Key appears',
      text: 'Add the key lying in the straw on the floor, where it fell.',
      area: 'key',
      when: 'present',
    },
  ],
  VillageSquare: [
    {
      id: 'bucket-taken',
      title: 'Bucket taken',
      text: 'Remove the bucket from the picture.',
      area: 'bucket',
      when: 'absent',
    },
  ],
  MirasHut: [
    {
      id: 'ancient-amulet-gone',
      title: 'Ancient Amulet gone',
      text: 'Remove the ancient amulet from the picture.',
      area: 'ancient-amulet',
      when: 'absent',
    },
  ],
  BlacksmithsForge: [
    {
      id: 'horseshoe-taken',
      title: 'Horseshoe taken',
      text: 'Remove the horseshoe from the picture.',
      area: 'horseshoe',
      when: 'absent',
    },
  ],
  GeneralStore: [
    {
      id: 'shutters-raised',
      title: 'Shutters raised',
      text: 'Raise the window shutters all the way.',
      when: (c) => Shopkeeper.isStoreOpen(c.state),
    },
    {
      id: 'rope-gone',
      title: 'Rope gone',
      text: 'Remove the rope from the picture.',
      area: 'rope',
      when: 'absent',
    },
    {
      id: 'matches-gone',
      title: 'Matches gone',
      text: 'Remove the matches from the picture.',
      area: 'matches',
      when: 'absent',
    },
    {
      id: 'patches-appears',
      title: 'Patches appears',
      text: 'Add Patches, a small cat with ginger, black and white patchwork fur.',
      area: 'patches',
      when: 'present',
    },
  ],
  OldMill: [
    {
      id: 'millstone-fragment-appears',
      title: 'Millstone Fragment appears',
      text: 'Add the millstone fragment to the picture.',
      area: 'millstone-fragment',
      when: 'present',
    },
    {
      id: 'mechanism-jammed',
      title: 'Mechanism jammed',
      text: 'Jam a rope through the black-iron mechanism, which hangs still.',
      area: 'mechanism',
      when: (c) => {
        const mechanism = c.things.get('mechanism')
        return mechanism instanceof Mechanism && mechanism.repaired
      },
    },
  ],
  Riverbank: [
    {
      id: 'mothers-letter-appears',
      title: "Mother's Letter appears",
      text:
        'Tip the smooth stone askew beside a hole dug in the mud, with a ' +
        'small open tin.',
      area: 'mothers-letter',
      when: 'present',
    },
  ],
  ForestPath: [
    {
      id: 'vines-cut',
      title: 'Vines cut',
      text: 'Show the vines cut away from the alcove behind them.',
      area: 'vines',
      when: 'absent',
    },
    {
      id: 'stick-appears',
      title: 'Stick appears',
      text: 'Add the stick to the picture.',
      area: 'stick',
      over: 'vines-cut',
      layer: 1,
      when: 'present',
    },
    {
      id: 'snare-appears',
      title: 'Snare appears',
      text: 'Add the snare in the alcove, with a fox kit caught in it.',
      area: 'snare',
      over: 'vines-cut',
      layer: 1,
      when: 'present',
    },
    {
      id: 'snare-cut',
      title: 'Snare cut',
      text: 'Show the snare cut and empty, the fox kit gone.',
      area: 'snare',
      over: 'snare-appears',
      layer: 2,
      when: (c) => {
        const snare = c.things.get('snare')
        return snare instanceof Snare && snare.freed
      },
    },
    {
      id: 'wild-berries-appears',
      title: 'Wild Berries appears',
      text: 'Add the wild berries to the picture.',
      area: 'wild-berries',
      when: 'present',
    },
  ],
  HiddenGlade: [
    {
      id: 'shiny-pebble-taken',
      title: 'Shiny Pebble taken',
      text: 'Remove the shiny pebble from the picture.',
      area: 'shiny-pebble',
      when: 'absent',
    },
    {
      id: 'rare-flower-appears',
      title: 'Rare Flower appears',
      text:
        'Add the rare flower: deep purple petals with gold at the centre, ' +
        'faintly glowing.',
      area: 'rare-flower',
      when: 'present',
    },
    {
      id: 'deer-appears',
      title: 'Deer appears',
      text: 'Add Deer to the picture.',
      area: 'deer',
      when: 'present',
    },
    // The light comes only after the deer (the flower it brings buys the
    // Light spell, and the flower is gone by then), so the lit glade is
    // painted over the deer and the deer stays in it.
    {
      id: 'darkness-lifted',
      title: 'Darkness lifted',
      text:
        'Lying on the glade with the deer: make the glade sunlit, the ' +
        'unnatural dimness gone, warm daylight falling through the gap in ' +
        'the canopy, the deer still there.',
      over: 'deer-appears',
      layer: 1,
      // Once the light spell has lifted the darkness; the room's own flag, so
      // it holds whichever room the player stands in.
      when: (c) => {
        const glade = c.state.allRooms.HiddenGlade
        return glade instanceof HiddenGlade && glade.lightSpellCast
      },
    },
    // The pebble can be taken before or after the light, so it is gone on the
    // dark picture and again on the lit one.
    {
      id: 'shiny-pebble-lit-taken',
      title: 'Shiny Pebble taken, lit glade',
      text: 'Remove the shiny pebble from the sunlit picture.',
      area: 'shiny-pebble',
      over: 'darkness-lifted',
      layer: 2,
      when: (c) => {
        const glade = c.state.allRooms.HiddenGlade
        return (
          glade instanceof HiddenGlade &&
          glade.lightSpellCast &&
          !c.things.has('shiny-pebble')
        )
      },
    },
  ],
  VillageChapel: [
    // The candle's light covers almost the whole picture: the locket (layer 1) lies on it.
    {
      id: 'candle-lit',
      title: 'Candle lit',
      text: 'Light the candle on the altar: a small steady flame, and the dark corner beside it lit.',
      area: 'candle',
      when: (c) => {
        const candle = c.things.get('candle')
        return candle instanceof Candle && candle.isLit
      },
    },
    {
      id: 'locket-appears',
      title: 'Locket appears',
      text: 'Add the locket to the picture.',
      area: 'locket',
      when: 'present',
      layer: 1,
    },
  ],
  RoadToGreendale: [
    {
      id: 'rusty-saw-taken',
      title: 'Rusty Saw taken',
      text: 'Remove the rusty saw from the picture.',
      area: 'rusty-saw',
      when: 'absent',
    },
  ],
  VillageWell: [
    {
      id: 'well-purified',
      title: 'Well purified',
      text: 'Make the water in the well clear and bright instead of dark and green.',
      area: 'well',
      when: (c) => {
        const well = c.things.get('well')
        return well instanceof Well && well.isPurified
      },
    },
  ],
}

/**
 * The patches of the rooms' other pictures, by room key then picture variant.
 * The shed seen from inside shows the box, the shovel and Patches when the
 * door opens (the shovel goes once taken); the rod and the magnet turn up on a search, and Patches goes
 * once coaxed out.
 */
export const ACT1_VARIANT_PATCHES: Readonly<
  Record<string, Readonly<Record<string, readonly ImagePatch[]>>>
> = {
  AbandonedShed: {
    inside: [
      {
        id: 'broken-shovel-taken',
        title: 'Broken Shovel taken',
        text: 'Take the broken shovel out of the picture.',
        area: 'broken-shovel',
        when: 'absent',
      },
      {
        id: 'patches-gone',
        title: 'Patches gone',
        text: 'Take the eyes behind the crates out of the picture.',
        area: 'patches',
        when: 'absent',
      },
      {
        id: 'fishing-rod-appears',
        title: 'Fishing Rod appears',
        text: 'Add the fishing rod up on the dusty shelves.',
        area: 'fishing-rod',
        when: 'present',
      },
      {
        id: 'magnet-appears',
        title: 'Magnet appears',
        text: 'Add the magnet up on the dusty shelves.',
        area: 'magnet',
        when: 'present',
      },
    ],
  },
}
