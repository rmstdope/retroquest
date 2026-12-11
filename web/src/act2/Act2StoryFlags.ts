/** Story flag constants for Act II: Greendale & The Forest Edge */
// Main Quest Progression Flags
export const FLAG_SPOKEN_TO_SIR_CEDRIC = 'spoken_to_sir_cedric'
export const FLAG_GATHERING_STORM_COMPLETED = 'gathering_storm_completed'
export const FLAG_CEDRIC_RECOGNISED_SIGIL = 'cedric_recognised_sigil'
/** Set when the prophetic vision has been shared with Sir Cedric; he then waits for Elior to answer. */
export const FLAG_VISION_SHARED = 'vision_shared'

// Greendale Phase Quest Flags
export const FLAG_DEMONSTRATED_COMBAT_SKILLS = 'demonstrated_combat_skills'
export const FLAG_SUPPLIES_QUEST_COMPLETED = 'supplies_quest_completed'
/** Set when Sir Cedric hands Elior the coins for the supplies, on the talk after the Knight's Test. */
export const FLAG_CEDRIC_PAID_FOR_SUPPLIES = 'cedric_paid_for_supplies'
export const FLAG_HEALERS_APPRENTICE_ACCEPTED = 'healers_apprentice_accepted'
export const FLAG_HEALERS_APPRENTICE_COMPLETED = 'healers_apprentice_completed'
export const FLAG_CEDRIKS_HONOR_ACCEPTED = 'cedriks_honor_accepted'
export const FLAG_CEDRIKS_HONOR_COMPLETED = 'cedriks_honor_completed'
export const FLAG_SQUIRES_TALKED_TO = 'squires_talked_to'
export const FLAG_INNKEEPERS_DAUGHTER_COMPLETED =
  'innkeepers_daughter_completed'
export const FLAG_ANCIENT_LIBRARY_ACCEPTED = 'ancient_library_accepted'
export const FLAG_ANCIENT_LIBRARY_COMPLETED = 'ancient_library_completed'

// Forest Phase Quest Flags
export const FLAG_HERMITS_WARNING_ACCEPTED = 'hermits_warning_accepted'
export const FLAG_HERMITS_WARNING_COMPLETED = 'hermits_warning_completed'
export const FLAG_WHISPERS_IN_WIND_COMPLETED = 'whispers_in_wind_completed'
export const FLAG_LOST_CARAVAN_COMPLETED = 'lost_caravan_completed'

// Character Relationship Flags
/** Set when Nyx has judged Elior; no quest owns it, and the stored name predates the constant's. */
export const FLAG_NYX_TRIALS_PASSED = 'nyx_trials_completed'
export const FLAG_KNOWS_ELENA_CURSE = 'knows_elena_curse'
export const FLAG_SPECTRAL_LIBRARIAN_FRIENDLY = 'spectral_librarian_friendly'
/** Set once the Spectral Librarian has spoken the glance line about the amulet. */
export const FLAG_LIBRARIAN_NOTICED_AMULET = 'librarian_noticed_amulet'
/** Set once the Spectral Librarian has confessed to wearing the Wardens' mark. */
export const FLAG_LIBRARIAN_CONFESSED = 'librarian_confessed'

// Learning and Interaction Flags
export const FLAG_SHOWED_JOURNAL_TO_HISTORIANS = 'showed_journal_to_historians'
export const FLAG_READ_TRAVELERS_JOURNAL = 'read_travelers_journal'
export const FLAG_READ_SQUIRES_DIARY = 'read_squires_diary'
export const FLAG_EXAMINED_SECRET_DOCUMENTS = 'examined_secret_documents'
export const FLAG_SPOKEN_TO_CARAVAN_MASTER = 'spoken_to_caravan_master'
export const FLAG_COURT_HERALD_FORMAL_PRESENTATION =
  'court_herald_formal_presentation'
export const FLAG_READ_ANCIENT_CHRONICLE = 'read_ancient_chronicle'
export const FLAG_RESEARCHED_FAMILY_HERITAGE = 'researched_family_heritage'
export const FLAG_HELPED_ELDERLY_RESIDENTS = 'helped_elderly_residents'
export const FLAG_FOUND_RAVINE = 'found_ravine'
/** Set when nature sense found the ravine; cleared once forest speech tells the creatures' story. */
export const FLAG_RAVINE_STORY_PENDING = 'ravine_story_pending'
export const FLAG_FOUND_LOST_CARAVAN = 'found_lost_caravan'
export const FLAG_PROTECTIVE_CHARM_USED_FOREST_ENTRANCE =
  'protective_charm_used_forest_entrance'
export const FLAG_ENHANCED_LANTERN_USED_FOREST_ENTRANCE =
  'enhanced_lantern_used_forest_entrance'
export const FLAG_FOREST_GUARDIANS_RIDDLES_OFFERED =
  'forest_guardians_riddles_offered'
export const FLAG_FOREST_GUARDIANS_RIDDLES_COMPLETED =
  'forest_guardians_riddles_completed'
export const FLAG_WHISPERS_IN_WIND_OFFERED = 'whispers_in_wind_offered'
export const FLAG_MENDED_LIBRARY_ENCHANTMENTS = 'mended_library_enchantments'

// Optional virtue moments (recorded in the cross-act virtue record)
/** Virtue keys Act II records; each is optional and recorded once. */
export const VIRTUE_MERCY = 'mercy'
export const VIRTUE_TRUTH = 'truth'
export const VIRTUE_SELFLESS = 'selfless'
/** Set once the mountain flower has gone to the Families' sick child. */
export const FLAG_WREN_FLOWER_GIVEN = 'wren_flower_given'
/** Set once Elior has told Marcus the curse was set on Elena on purpose. */
export const FLAG_MARCUS_TOLD_TRUTH = 'marcus_told_truth'
/** Set once Elior has spoken to Thorne for Brenn. */
export const FLAG_BRENN_FORGIVEN = 'brenn_forgiven'
/** Set once greater heal has been cast on Elena (the first step of her cure). */
export const FLAG_ELENA_HEALED = 'elena_healed'
/** Set once greater heal has been cast on the rescued merchants. */
export const FLAG_MERCHANTS_HEALED = 'merchants_healed'
/** Set once Thorne has said his line about the healed merchants. */
export const FLAG_THORNE_HEALING_TOLD = 'thorne_healing_told'
/** Set once Lyria has given her three-step diagnosis of Elena's curse. */
export const FLAG_LYRIA_DIAGNOSED = 'lyria_diagnosed'
/** Set once Elior has given the silver leaves to Master Healer Lyria. */
export const FLAG_LYRIA_SILVER_LEAVES_GIVEN = 'lyria_silver_leaves_given'

/** Names of the quests that raise a completed flag (see `Quest.completedFlag`). */
export const QUEST_KNIGHTS_TEST = "The Knight's Test"
export const QUEST_ECHOES_OF_THE_PAST = 'Echoes of the Past'
export const QUEST_CEDRIKS_LOST_HONOR = "Cedric's Lost Honor"
export const QUEST_SUPPLIES_FOR_THE_JOURNEY = 'Supplies for the Journey'
export const QUEST_FOREST_GUARDIANS_RIDDLES = "The Forest Guardian's Riddles"
export const QUEST_HEALERS_APPRENTICE = "The Healer's Apprentice"
export const QUEST_ANCIENT_LIBRARY = 'The Ancient Library'
export const QUEST_GATHERING_STORM = 'The Gathering Storm'
export const QUEST_HERMITS_WARNING = "The Hermit's Warning"
export const QUEST_INNKEEPERS_DAUGHTER = "The Innkeeper's Daughter"
export const QUEST_LOST_CARAVAN = "The Merchant's Lost Caravan"
export const QUEST_WHISPERS_IN_THE_WIND = 'Whispers in the Wind'
/** Set once the Historians have told of the first grant and the oath (said once). */
export const FLAG_HISTORIANS_OATH_LINE_SAID = 'historians_oath_line_said'
/** Set once the Court Herald has said the crowning oath (said once). */
export const FLAG_COURT_HERALD_OATH_LINE_SAID = 'court_herald_oath_line_said'
/** Set once the Spectral Librarian has said who named the land (said once). */
export const FLAG_LIBRARIAN_NAMED_THE_LAND = 'librarian_named_the_land'
/** Set once Sir Cedric has said he swore the crown's oath (said once). */
export const FLAG_CEDRIC_OATH_LINE_SAID = 'cedric_oath_line_said'

/** The flag set once the water nymphs' riddle number `riddle` (1-based) is answered. */
export function waterNymphRiddleFlag(riddle: number): string {
  return `water_nymph_riddle_${riddle}_completed`
}

/**
 * The optional moments this act records with `recordMoment`, for the Steam
 * achievements (the desktop game's table holds the same ids).
 */
export const MOMENT_CHILD_FLOWER = 'child_flower'
export const MOMENT_MARCUS_TRUTH = 'marcus_truth'
export const MOMENT_BRENN_FORGIVEN = 'brenn_forgiven'
export const MOMENT_LORE_GRANT = 'lore2_grant'
export const MOMENT_LORE_OATH = 'lore2_oath'
export const MOMENT_LORE_LIBRARIAN = 'lore2_librarian'
export const MOMENT_LORE_CEDRIC = 'lore2_cedric'

/**
 * The optional moments a story flag already says happened, as `[flag, moment]`
 * pairs: a save made before moments were recorded gets them on load.
 */
export const MOMENTS_FROM_FLAGS: readonly (readonly [string, string])[] = [
  [FLAG_WREN_FLOWER_GIVEN, MOMENT_CHILD_FLOWER],
  [FLAG_MARCUS_TOLD_TRUTH, MOMENT_MARCUS_TRUTH],
  [FLAG_BRENN_FORGIVEN, MOMENT_BRENN_FORGIVEN],
  [FLAG_HISTORIANS_OATH_LINE_SAID, MOMENT_LORE_GRANT],
  [FLAG_COURT_HERALD_OATH_LINE_SAID, MOMENT_LORE_OATH],
  [FLAG_LIBRARIAN_NAMED_THE_LAND, MOMENT_LORE_LIBRARIAN],
  [FLAG_CEDRIC_OATH_LINE_SAID, MOMENT_LORE_CEDRIC],
]
