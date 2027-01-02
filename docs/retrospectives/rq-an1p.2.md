# rq-an1p.2: an in-view check passed with a sliver of the card showing

## What happened

The acceptance said Load game opens with the ring on the newest save, scrolled to it.
`e2e/fromDemo.spec.ts` checked the ringed card with `toBeInViewport()` and passed, though the
dialog never scrolled. Verification found it: at 1280x800 41 of the card's 116 px showed, at
1024x640 none.

## Why

`toBeInViewport()` without a `ratio` passes when any part of the element is visible. The spec also
ran at one window size with one demo save, so there was nothing to scroll.

## Cost

A failed verification, a P0 rework pass and a second pull request (#1735).

## Prevent by

A spec proving that something is scrolled to uses `toBeInViewport({ ratio: 1 })`, at a window
size and with enough content that it fails without the scroll. Run it once with the scroll
removed.

## Seen before

No.
