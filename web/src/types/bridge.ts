/** Types the bridge hands the UI (the engine's read-model types, re-exported). */
import type { SavePicture } from '@/lantern/pictureState'

export type {
  ActStats,
  CompletionTree,
  MapExit,
  MapPlace,
  MusicInfo,
  NamedItem,
  QuestDetails,
  QuestPayloads,
  QuestProgress,
  QuestReport,
  QuestSummary,
  ResultScreen,
  RoomWare,
  SayWord,
} from '@/engine'

export type { SavePicture }

/** One entry in the 8-slot save system. */
export interface SaveSlot {
  /** 1–8, 0 for the quick save, or -1 for a save made under a name. */
  slot: number
  /** The name a named save was made under (`save <name>`); unset for the quick save and the slots. */
  name?: string
  act: string | null
  room: string | null
  timestamp: string | null
  /** The act's quests done/total when saved (null for older saves). */
  quests: { completed: number; total: number } | null
  /** The picture of the room as the player left it; unset for saves made before it was kept. */
  picture?: SavePicture
  /** True for a save made by an older version of the game, which can no longer be loaded. */
  outdated?: boolean
  /** True for a demo played to its end; `room` then says so. */
  finished?: boolean
  /** True for a save the demo on this computer made; the full game only reads it. */
  demo?: boolean
}

/** Direction → destination room name. */
export interface RoomExits {
  [direction: string]: string
}
