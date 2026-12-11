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
