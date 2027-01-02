/**
 * The keys the game's saves are kept under in `appStorage`. The desktop game
 * keeps these, and only these, in files of their own that Steam Cloud can
 * carry between computers; every other key stays on the device.
 */

/** The quick save's data. */
export const QUICK_KEY = 'retroquest_save'
/** The quick save's details (when, where, quests). */
export const QUICK_META_KEY = 'retroquest_save_meta'
/** The quick save's story so far (JSON), written with it. */
export const QUICK_STORY_KEY = 'retroquest_save_story'
/** The numbered save slots. */
export const SLOTS_KEY = 'retroquest_save_slots'
/** The saves made under a name. */
export const NAMED_KEY = 'retroquest_named_saves'
/** The autosave: its data, details and story in one, so it is written whole or not at all. */
export const AUTOSAVE_KEY = 'retroquest_autosave'

/** The player's settings (look, text size, volumes, motion, menu clicks). */
export const SETTINGS_KEY = 'retroquest_settings'
/** Whether the tutorial is on. */
export const TUTORIAL_KEY = 'retroquest_tutorial'

/**
 * The settings the demo hands on to the full game, which takes them over the
 * first time it opens.
 */
export const SHARED_SETTING_KEYS: readonly string[] = [
  SETTINGS_KEY,
  TUTORIAL_KEY,
]

/**
 * The save keys, in the groups that hold one save between them: the quick
 * save's data, details and story belong together, and must never be mixed
 * with another quick save's.
 */
export const SAVE_GROUPS: readonly (readonly string[])[] = [
  [QUICK_KEY, QUICK_META_KEY, QUICK_STORY_KEY],
  [SLOTS_KEY],
  [NAMED_KEY],
  [AUTOSAVE_KEY],
]

/** Every key a save is kept under. */
export const SAVE_KEYS: readonly string[] = SAVE_GROUPS.flat()

/** Whether `key` is one a save is kept under. */
export function isSaveKey(key: string): boolean {
  return SAVE_KEYS.includes(key)
}
