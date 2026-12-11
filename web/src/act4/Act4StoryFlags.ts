/**
 * Story flag constants for Act 4.
 *
 * Use these constants to avoid magic strings when checking Act IV progression.
 */

// Fortress infiltration phase flags
export const FLAG_ACT4_SHATTERED_WARD_GUARDIANS_STARTED =
  'act4_shattered_ward_guardians_started'
export const FLAG_ACT4_SHATTERED_WARD_GUARDIANS_COMPLETED =
  'act4_shattered_ward_guardians_completed'
export const FLAG_ACT4_BARRIERS_DISABLED = 'act4_barriers_disabled'

export const FLAG_ACT4_TRAPPED_SERVANTS_STARTED =
  'act4_trapped_servants_started'
export const FLAG_ACT4_TRAPPED_SERVANTS_COMPLETED =
  'act4_trapped_servants_completed'
export const FLAG_ACT4_SERVANTS_TRUST_EARNED = 'act4_servants_trust_earned'
export const FLAG_ACT4_SERVANTS_FREED = 'act4_servants_freed'

export const FLAG_ACT4_MAZE_OF_MIRRORS_STARTED = 'act4_maze_of_mirrors_started'
export const FLAG_ACT4_MAZE_OF_MIRRORS_COMPLETED =
  'act4_maze_of_mirrors_completed'
/** The last turn of the Mirror Labyrinth has been walked; the quest completes on it. */
export const FLAG_ACT4_MAZE_SOLVED = 'act4_maze_solved'

// Lieutenant confrontation phase flags
export const FLAG_ACT4_KNIGHT_OF_DESPAIR_STARTED =
  'act4_knight_of_despair_started'
export const FLAG_ACT4_KNIGHT_OF_DESPAIR_COMPLETED =
  'act4_knight_of_despair_completed'
/** The awake captain has told the player of the man in grey (once, after the knight's redemption). */
export const FLAG_ACT4_CAPTAIN_MAN_IN_GREY_TOLD =
  'act4_captain_man_in_grey_told'
export const FLAG_ACT4_KNIGHTS_REDEMPTION_ACQUIRED =
  'act4_knights_redemption_acquired'
export const FLAG_ACT4_ENHANCED_ECHO_STONE_ACQUIRED =
  'act4_enhanced_echo_stone_acquired'
export const FLAG_ACT4_KNIGHT_SEEN_THROUGH = 'act4_knight_seen_through'
/** Truth Sight has been cast on the hall's banners. */
export const FLAG_ACT4_BANNERS_SEEN = 'act4_banners_seen'
/** Truth Sight has been cast on the Echo Stone. */
export const FLAG_ACT4_ECHO_STONE_HEARD = 'act4_echo_stone_heard'
/** Heart's Truth has been cast on the Sorceress's staff. */
export const FLAG_ACT4_STAFF_HEARD = 'act4_staff_heard'
/** Heart's Truth has been cast on the chamber's whispering crystals. */
export const FLAG_ACT4_WHISPERS_HEARD = 'act4_whispers_heard'
export const FLAG_ACT4_GUARDIANS_CHAIN_RAISED = 'act4_guardians_chain_raised'
/** Elior has given the Guardian's Chain to the freed captain, who has left. */
export const FLAG_ACT4_CHAIN_GIVEN = 'act4_chain_given'
/** The Loyalty Token has been raised in the Hall of Echoes against the knight's despair. */
export const FLAG_ACT4_LOYALTY_TOKEN_RAISED_IN_HALL =
  'act4_loyalty_token_raised_in_hall'
/** Sir Cedric has forgiven the knight (after the warriors were put to rest). */
export const FLAG_ACT4_CEDRIC_FORGAVE = 'act4_cedric_forgave'
export const FLAG_ACT4_WARRIORS_AT_PEACE = 'act4_warriors_at_peace'
/** Mira has been named to the whispers in the Tower of Shadows. */
export const FLAG_ACT4_WHISPERS_MIRA_NAMED = 'act4_whispers_mira_named'
/** Sir Cedric has been named to the whispers in the Tower of Shadows. */
export const FLAG_ACT4_WHISPERS_CEDRIC_NAMED = 'act4_whispers_cedric_named'
/** Nyx has been named to the whispers in the Tower of Shadows. */
export const FLAG_ACT4_WHISPERS_NYX_NAMED = 'act4_whispers_nyx_named'
/** All three friends are named; the whispers are gone and the tower stair is open. */
export const FLAG_ACT4_TOWER_STAIR_OPEN = 'act4_tower_stair_open'
/** The flag older saves used for the stair opening; `Act4.afterLoad` carries it over. */
export const LEGACY_FLAG_ACT4_LOYALTY_TOKEN_RAISED = 'act4_loyalty_token_raised'
export const FLAG_ACT4_BADGE_SHOWN = 'act4_badge_shown'
export const FLAG_ACT4_HEARTS_TRUTH_CAST = 'act4_hearts_truth_cast'

export const FLAG_ACT4_SORCERESS_OF_LIES_STARTED =
  'act4_sorceress_of_lies_started'
export const FLAG_ACT4_SORCERESS_OF_LIES_COMPLETED =
  'act4_sorceress_of_lies_completed'
export const FLAG_ACT4_SORCERESS_TRUTH_ACQUIRED =
  'act4_sorceress_truth_acquired'

export const FLAG_ACT4_SHADOW_OF_THE_PAST_STARTED =
  'act4_shadow_of_the_past_started'
export const FLAG_ACT4_SHADOW_OF_THE_PAST_COMPLETED =
  'act4_shadow_of_the_past_completed'
/** The Shadow has been answered and waits; the quest completes on it. */
export const FLAG_ACT4_SHADOW_AT_PEACE = 'act4_shadow_at_peace'
/** The Echo Stone has mended the Memory Vault's orbs; the Shadow has a face. */
export const FLAG_ACT4_MEMORY_ORBS_MENDED = 'act4_memory_orbs_mended'
/** The Sorceress's mask has been shown to the Shadow. */
export const FLAG_ACT4_SHADOW_MASK_SHOWN = 'act4_shadow_mask_shown'
/** The Shadow has said who he is and his whole sentence (by talk or on being answered). */
export const FLAG_ACT4_SHADOW_REVEAL_HEARD = 'act4_shadow_reveal_heard'
/** The Ancient Amulet has opened the sealed door to the Parents' Vault. */
export const FLAG_ACT4_VAULT_DOOR_OPENED = 'act4_vault_door_opened'

// Inner sanctum phase flags
export const FLAG_ACT4_LIFELIGHT_ELIXIR_CONSUMED =
  'act4_lifelight_elixir_consumed'

export const FLAG_ACT4_PARENTS_LEGACY_STARTED = 'act4_parents_legacy_started'
export const FLAG_ACT4_PARENTS_LEGACY_COMPLETED =
  'act4_parents_legacy_completed'
/** The memories have played in the Parents' Vault; the quest completes on it. */
export const FLAG_ACT4_MEMORIES_SEEN = 'act4_memories_seen'

// Final confrontation flags
/** Malakar has made his offer in the Throne Chamber. */
export const FLAG_ACT4_THRONE_OFFER_HEARD = 'act4_throne_offer_heard'
/** Elior has answered Malakar with the refrain. */
export const FLAG_ACT4_THRONE_REFRAIN_SAID = 'act4_throne_refrain_said'
/** The elixir was held out to Malakar before the refrain (plays once). */
export const FLAG_ACT4_THRONE_EARLY_ELIXIR_SEEN =
  'act4_throne_early_elixir_seen'
/** The amulet was raised before the refrain and burned Malakar (plays once). */
export const FLAG_ACT4_THRONE_EARLY_AMULET_SEEN =
  'act4_throne_early_amulet_seen'
/** The amulet was given to Malakar after his offer: the Bargain was seen (plays once). */
export const FLAG_ACT4_THRONE_BARGAIN_SEEN = 'act4_throne_bargain_seen'
/** The Ancient Amulet has opened in the Throne Chamber. */
export const FLAG_ACT4_THRONE_AMULET_OPENED = 'act4_throne_amulet_opened'
/** The Lifelight Elixir was given to Malakar. */
export const FLAG_ACT4_ELIXIR_ON_MALAKAR = 'act4_elixir_on_malakar'
/** The Lifelight Elixir broke the crystal prison and freed King Alden. */
export const FLAG_ACT4_ELIXIR_ON_KING = 'act4_elixir_on_king'
export const FLAG_ACT4_FINAL_STAND_STARTED = 'act4_final_stand_started'
export const FLAG_ACT4_FINAL_STAND_COMPLETED = 'act4_final_stand_completed'

// Main quest lifecycle flags
export const FLAG_ACT4_MAIN_STARTED = 'act4_main_started'
export const FLAG_ACT4_MAIN_COMPLETED = 'act4_main_completed'

// Ending choice flags
export const FLAG_ACT4_REDEMPTION_ENDING = 'act4_redemption_ending'
export const FLAG_ACT4_JUSTICE_ENDING = 'act4_justice_ending'
export const FLAG_ACT4_SACRIFICE_ENDING = 'act4_sacrifice_ending'
/** Elior has said "forgiveness" to the healed Malakar and learned the spell. */
export const FLAG_ACT4_FORGIVENESS_SAID = 'act4_forgiveness_said'
/** Elior has said "justice" to Malakar; the amulet is waiting. */
export const FLAG_ACT4_JUSTICE_SAID = 'act4_justice_said'
/** Elior has said "sacrifice" to Malakar; the amulet is waiting. */
export const FLAG_ACT4_SACRIFICE_SAID = 'act4_sacrifice_said'
/** Elior has walked home to Willowbrook Field. */
export const FLAG_ACT4_HOME_REACHED = 'act4_home_reached'
/** Elior has cast grow on the field: the story is over. */
export const FLAG_ACT4_FIELD_GREEN = 'act4_field_green'

// The True Self in the Mirror Labyrinth (optional)
export const FLAG_ACT4_TRUTH_TOLD = 'act4_truth_told'

/** The virtue moment recorded when Elior tells the True Self the truth. */
export const VIRTUE_TRUTH = 'truth'

/**
 * Act I's flag for the Vegetable Field watered with purified well water,
 * carried into Act IV by `Act1.carriedFlags`; the epilogue field remembers it.
 * The string is Act I's, since acts share no code.
 */
export const FLAG_FIELD_WATERED_IN_ACT1 = 'vegetable_field_watered'

/** The virtue moment recorded when Elior puts the Ghostly Warriors to rest. */
export const VIRTUE_MERCY = 'mercy'

/** The virtue moment recorded for help that gains nothing. */
export const VIRTUE_SELFLESS = 'selfless'

// Messages for the epilogue: each is passed on only if Elior heard it.
/** The freed captain asked Elior to tell Sir Cedric he is sorry. */
export const FLAG_ACT4_CAPTAIN_APOLOGY_HEARD = 'act4_captain_apology_heard'
/** Malakar, after the Redemption ending, asked Elior to tell Mira he is sorry. */
export const FLAG_ACT4_MALAKAR_MESSAGE_HEARD = 'act4_malakar_message_heard'
/** The redeemed Sorceress asked Elior to tell Elena she is sorry. */
export const FLAG_ACT4_ELENA_MESSAGE_HEARD = 'act4_elena_message_heard'
/** Set once King Alden has said his ending line (his next talk is the oath). */
export const FLAG_ACT4_KING_ENDING_LINE_SAID = 'act4_king_ending_line_said'
/** Set once King Alden has said the oath he kept (said once). */
export const FLAG_ACT4_KING_OATH_SAID = 'act4_king_oath_said'

/**
 * The optional moments this act records with `recordMoment`, for the Steam
 * achievements (the desktop game's table holds the same ids).
 */
export const MOMENT_CAPTAIN_CHAIN = 'captain_chain'
export const MOMENT_REFLECTION_TRUTH = 'reflection_truth'
export const MOMENT_WARRIORS_REST = 'warriors_rest'
export const MOMENT_BARGAIN = 'bargain'
export const MOMENT_NYX_GIFTS = 'nyx_gifts'
export const MOMENT_LORE_GATES = 'lore4_gates'
export const MOMENT_LORE_KING = 'lore4_king'
export const MOMENT_LORE_MOOR = 'lore4_moor'

/**
 * The optional moments a story flag already says happened, as `[flag, moment]`
 * pairs: a save made before moments were recorded gets them on load.
 */
export const MOMENTS_FROM_FLAGS: readonly (readonly [string, string])[] = [
  [FLAG_ACT4_CHAIN_GIVEN, MOMENT_CAPTAIN_CHAIN],
  [FLAG_ACT4_TRUTH_TOLD, MOMENT_REFLECTION_TRUTH],
  [FLAG_ACT4_WARRIORS_AT_PEACE, MOMENT_WARRIORS_REST],
  [FLAG_ACT4_THRONE_BARGAIN_SEEN, MOMENT_BARGAIN],
  [FLAG_ACT4_KING_OATH_SAID, MOMENT_LORE_KING],
]
