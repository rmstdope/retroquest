# Steam art

The chosen store, library and achievement pictures land here, ready to upload to Steamworks by
hand. Content Studio makes and chooses them on its **Steam** page, under Images. The folder is outside `web/`, so neither the web game nor the desktop game ships it. It holds
no pictures until the navigator has made and chosen them in Content Studio.

The game writes the list the studio paints from (`tts/steam/images.json`, 37 pictures, each with
its place here) with `tts/extract-steam.ts`, from `web/src/lantern/steamImages.ts`. Sizes were read from Steamworks on 2026-12-25.

| File | Size | Where Steam shows it |
|---|---|---|
| `steam/store/header.png` | 920 × 430 | top of the store page |
| `steam/store/small.png` | 462 × 174 | search lists |
| `steam/store/main.png` | 1232 × 706 | Steam's front page |
| `steam/store/vertical.png` | 748 × 896 | seasonal sales |
| `steam/library/capsule.png` | 600 × 900 | the player's library |
| `steam/library/hero.png` | 3840 × 1240 | the game's page there, no words |
| `steam/library/logo.png` | 1280 wide, any height | the name alone (the supplied lettering) |
| `steam/library/icon.jpg` | 184 × 184 | small lists; Steam asks for JPEG here |
| `steam/achievements/<API name>_ACHIEVED.png` | 256 × 256 | one for each of the 30 achievements |

## The lettering

Put the name, "Tales of Twinmoor", at `steam/library/logo.png`. It is one file with two uses: the
studio lays it on the store header, search picture, front page picture, sale picture and library
capsule, and you upload the same file to Steam as the library logo. The studio only reads it.

Save it as a PNG, 1280 wide, cut close around the name, with nothing behind it; its height is
whatever the name needs. A name at least 2.2 times as wide as it is high fills the width given to
it on every picture. Until the file is there, those five pictures can be painted and chosen but are
not saved. The painter never writes the name.

## The icons

An icon is the painted thing in a pale disc with a thin cream rim, inset 8%, on a flat colour for
its kind: spells `#2f5488`, acts `#a8690f`, lore `#66748a`, moments `#4d7336`. Steamworks makes
the greyed icon itself.
