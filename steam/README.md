# Steam art

The chosen store, library and achievement pictures land here, ready to upload to Steamworks by
hand. The folder is outside `web/`, so neither the web game nor the desktop game ships it. It holds
no pictures until the navigator has made and chosen them in Content Studio.

The game writes the list the studio paints from (`tts/steam/images.json`, 37 pictures) and this
folder's table (`tts/steam/files.json`) with `tts/extract-steam.ts`; both come from
`web/src/lantern/steamImages.ts`. Sizes were read from Steamworks on 2026-12-25.

| File | Size | Where Steam shows it |
|---|---|---|
| `steam/store/header.png` | 920 × 430 | top of the store page |
| `steam/store/small.png` | 462 × 174 | search lists |
| `steam/store/main.png` | 1232 × 706 | Steam's front page |
| `steam/store/vertical.png` | 748 × 896 | seasonal sales |
| `steam/library/capsule.png` | 600 × 900 | the player's library |
| `steam/library/hero.png` | 3840 × 1240 | the game's page there, no words |
| `steam/library/logo.png` | 1280 × 720 | the name alone, see-through (the supplied lettering) |
| `steam/library/icon.jpg` | 184 × 184 | small lists; Steam asks for JPEG here |
| `steam/achievements/<API name>_ACHIEVED.png` | 256 × 256 | one for each of the 30 achievements |

The name ("Tales of Twinmoor") is the supplied lettering, laid on after painting; the painter never
writes it. An icon is the painted thing in a pale disc with a thin cream rim, inset 8%, on a flat
colour for its kind: spells `#2f5488`, acts `#a8690f`, lore `#66748a`, moments `#4d7336`.
Steamworks makes the greyed icon itself.

Content Studio cannot yet list pictures that belong to no act, write them to this folder, lay the
lettering or the disc over a take, or write a JPEG; each gap is a Content Studio bead.
