# Steam achievements

The Steam copy of the desktop game unlocks Steam achievements; every other copy, and the web
game, never mentions them. The game shows nothing of its own: Steam's pop-up, overlay and the
game's page in the Steam library show every achievement. Steam holds each achievement's name,
description and icon, so they are entered in Steamworks, from this page.

## Spells learned

Three milestones for learning spells. Each of the game's 17 spells counts once, the first time
it is learned in any game on the player's Steam account, and the count never goes down.

| API name | Name | Description | Progress |
|---|---|---|---|
| `FIRST_WORD` | The First Word | Learn a spell. | none |
| `NINE_WORDS` | Nine Words | Learn 9 spells. | `SPELLS_LEARNED`, 0 to 9 |
| `EVERY_WORD` | Every Word Remembered | Learn every spell. | `SPELLS_LEARNED`, 0 to 17 |

Two stats keep the count on Steam:

| API name | Holds |
|---|---|
| `SPELLS_LEARNED` | how many of the 17 spells were learned: the bars' stat |
| `SPELLS_COUNTED` | which spells were counted, one bit each, in the order of `SPELL_IDS` |

The game never asks Steam for a progress pop-up, so Steam's pop-up appears only when one is
earned; the bars move in Steam's list. The code is `web/src/desktop/spellAchievements.ts`. Its
`SPELL_IDS` decide each spell's bit, so a new spell is only ever added at the end of that list.

## Acts finished

Five achievements, none hidden. Each is earned the moment the act's closing page opens (not when
the player presses on), whatever came before it. Finishing Act IV earns two, *The Last Door*
first, then *Welcome Home*, whichever of the three endings was chosen. One already earned is left
alone. The code is `web/src/desktop/actAchievements.ts`.

| API name | Name | Description | Progress |
|---|---|---|---|
| `ACT_1_FINISHED` | The First Mile | Finish Act I. | none |
| `ACT_2_FINISHED` | Far From Home | Finish Act II. | none |
| `ACT_3_FINISHED` | Tested | Finish Act III. | none |
| `ACT_4_FINISHED` | The Last Door | Finish Act IV. | none |
| `GAME_FINISHED` | Welcome Home | Finish the game. | none |

## Loading a save

Whenever a save is loaded (Continue, or Load game from the title page or the menu), the game tells
the Steam copy which spells the save knows and how many acts it has finished (the acts it is past,
and the act whose closing page it is on). Everything that progress has earned and Steam does not
have is unlocked at once, in the order it would have been earned in play: *The First Word*, *The
First Mile*, *Nine Words*, *Far From Home*, *Tested*, *Every Word Remembered*, *The Last Door*,
*Welcome Home*. A save does not record when each spell was learned, so this order is fixed (Act I
teaches 7 spells, so nine comes in Act II; the 17th is learned in Act IV). Saves made before
achievements existed count the same way. The code is `web/src/desktop/saveAchievements.ts`.

## Optional moments and lore

22 achievements. The four lore achievements are **not hidden** and show a bar; the 18 others are
**hidden**: Steam shows only their count until each is earned. Each is earned the moment it
happens. The page names every optional moment found in the game being played (after every
command and load); a hidden one is unlocked the first time, and each lore find counts once in any
game on the Steam account, so the count only grows. Finding some of an act's lore earns nothing
until its last find. The code is `web/src/desktop/momentAchievements.ts`; the acts record moments
with `recordMoment` (ids in each `Act<N>StoryFlags.ts`, `MOMENT_*`).

| API name | Name | Description | Hidden | Progress |
|---|---|---|---|---|
| `LORE_ACT_1` | Two Moons | Find all the lore of Twinmoor in Act I. | no | `LORE_1_FOUND`, 0 to 5 |
| `LORE_ACT_2` | Kept Words | Find all the lore of Twinmoor in Act II. | no | `LORE_2_FOUND`, 0 to 4 |
| `LORE_ACT_3` | Old Stones | Find all the lore of Twinmoor in Act III. | no | `LORE_3_FOUND`, 0 to 3 |
| `LORE_ACT_4` | Two Moons Again | Find all the lore of Twinmoor in Act IV. | no | `LORE_4_FOUND`, 0 to 3 |
| `TILDA_TRUTH` | Credit Where It's Due | Tell Tilda the truth about the well. | yes | none |
| `MERCHANT_BREAD` | Bread for the Road | Give the merchant your fresh bread. | yes | none |
| `FOX_KIT_FREED` | Cut Loose | Free the fox kit from the snare. | yes | none |
| `STRANGER_AT_MILL` | The Grey Cloak | See the stranger at the Old Mill. | yes | none |
| `CHILD_FLOWER` | A Flower for the Child | Give the Mountain Flower to the sick child. | yes | none |
| `MARCUS_TRUTH` | Not Bad Luck | Tell Marcus the truth about Elena's curse. | yes | none |
| `BRENN_FORGIVEN` | A Word for Brenn | Speak for Brenn to Caravan Master Thorne. | yes | none |
| `WARDEN_TRUTH` | The Hard Truth | Tell the Pier Warden the truth about the ruins. | yes | none |
| `PHANTOMS_FREED` | Not Banished | Free the wandering phantoms without banishing them. | yes | none |
| `TOBIN_CHARM` | A Quiet Charm | Give Tobin the Quiet Charm. | yes | none |
| `PRISON_MENDED` | The Prison Mended | Mend the dragon's prison after taking the scale. | yes | none |
| `NAME_RESTORED` | His Name Restored | Restore Malakar's name on the Charred Inscription. | yes | none |
| `NOTEBOOK_READ` | In His Own Hand | Read Malakar's charred notebook. | yes | none |
| `CAPTAIN_CHAIN` | The Long Way Home | Give the captain the Guardian's Chain. | yes | none |
| `REFLECTION_TRUTH` | Face to Face | Tell your reflection the truth. | yes | none |
| `WARRIORS_REST` | Laid to Rest | Let the ghostly warriors rest. | yes | none |
| `BARGAIN` | The Bargain | Accept Malakar's offer at the throne. | yes | none |
| `NYX_GIFTS` | Gifts Returned | Give Nyx back her two gifts. | yes | none |

Eight stats keep the lore on Steam, for `n` = 1 to 4:

| API name | Holds |
|---|---|
| `LORE_<n>_FOUND` | how many of act `n`'s lore finds were counted: the bar's stat (max 5, 4, 3, 3) |
| `LORE_<n>_COUNTED` | which finds were counted, one bit each, in the order of `LORE_FINDS` (max 31, 15, 7, 7) |

The lore finds: Act I: the priest naming the land, the mark over the chapel door examined, Tilda's
moon rumour, Grandmother's line of the two moons, the moor seen from the road to Greendale. Act II:
the Historians' first grant, the Court Herald's crowning oath, the Spectral Librarian, Sir Cedric.
Act III: Malakar's charred notebook, the steles, the dragon's line. Act IV: the fortress gates' moor,
King Alden's oath, the closing moor line. The notebook read earns both *In His Own Hand* and a lore
find. Saves made before moments existed get the moments their story flags already show
(`MOMENTS_FROM_FLAGS`).

## What to enter in Steamworks

In the Steamworks partner site, open the app, then **Stats & Achievements**.

1. **Stats**, *New Stat*, twice:
   - `SPELLS_LEARNED`: type **INT**, set by **Client**, *Increment Only* ticked, min `0`,
     max `17`, default `0`, display name `Spells learned`.
   - `SPELLS_COUNTED`: type **INT**, set by **Client**, *Increment Only* ticked, min `0`,
     max `131071`, default `0`, display name `Spells counted`.
2. **Achievements**, *New Achievement*, once per row of the tables above: the API name, the name
   and the description exactly as written there, set by **Client**, not hidden, with an icon.
   For `NINE_WORDS` and `EVERY_WORD`, set *Progress Stat* to `SPELLS_LEARNED` with the minimum
   and maximum from the table; `FIRST_WORD` has no progress stat.
3. **Publish** the changes (*Publish → Prepare for Publishing → Publish*). Until they are
   published, Steam knows none of them and the game's calls change nothing.
4. For the optional moments: **Stats**, the eight `LORE_<n>_FOUND` and `LORE_<n>_COUNTED` (type
   **INT**, set by **Client**, *Increment Only*, min `0`, default `0`, max as in the table above).
   **Achievements**, once per row of the optional-moments table: set the **Hidden** box for the 18
   marked yes, set *Progress Stat* to `LORE_<n>_FOUND` with its maximum for the four lore ones.
   Publish them with the rest (step 3).
