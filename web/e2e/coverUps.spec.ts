/**
 * Nothing the player needs is hidden behind another layer (rq-v29l.10): the
 * names in the picture keep clear of new words, of the "Use … with" strip and of a bag picture's caption, and an open
 * journal or quest drawer has the bag tray (and so its caption) beside it,
 * not under it.
 */
import {
  test,
  expect,
  type Page,
  skipTelling,
  showNames,
  sendToGame as send,
  toTheCottage,
  withMotion,
} from './fixtures'

/** A placed area, in fractions of the picture. */
interface AreaFractions {
  x: number
  y: number
  width: number
  height: number
}

/**
 * The cottage's things on a 1280×800 window (the 16:9 picture trimmed to the
 * stage): the bread at the foot of the middle; the
 * hearth at the top of the middle, where the "Use … with" strip stands; the
 * grandmother just above the bag tray's middle, where a bag picture's caption
 * stands.
 */
const COVERED: Record<string, AreaFractions> = {
  bread: { x: 0.48, y: 0.827, width: 0.04, height: 0.05 },
  hearth: { x: 0.45, y: 0.11, width: 0.1, height: 0.06 },
  grandmother: { x: 0.41, y: 0.835, width: 0.06, height: 0.05 },
}

/** Stand in the cottage on a 1512×806 laptop with the things of `COVERED` (or `areas`) placed on its picture. */
async function toTheCoveredCottage(
  page: Page,
  areas: Record<string, AreaFractions> = COVERED,
): Promise<void> {
  await page.setViewportSize({ width: 1512, height: 806 })
  await toTheCottage(page, { areas })
}

/** A box on the screen. */
interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Whether two boxes share any area. */
function overlap(a: Box, b: Box): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
  )
}

/** Let the page draw `count` frames. */
async function nextFrames(page: Page, count = 2): Promise<void> {
  await page.evaluate(
    (frames) =>
      new Promise<void>((resolve) => {
        const step = (left: number): void => {
          if (left === 0) resolve()
          else requestAnimationFrame(() => step(left - 1))
        }
        step(frames)
      }),
    count,
  )
}

/** The marks and names in the picture that lie under or over the box of `selector`, by their thing. */
async function namesOver(page: Page, selector: string): Promise<string[]> {
  const cover = await page.locator(selector).boundingBox()
  if (!cover) throw new Error(`${selector} is not shown`)
  const over: string[] = []
  for (const spot of await page
    .locator('[data-area-name], [data-area-mark]')
    .all()) {
    const box = await spot.boundingBox()
    if (box && overlap(box, cover))
      over.push(
        (await spot.getAttribute('data-area-name')) ??
          `mark of ${await spot.getAttribute('data-area-mark')}`,
      )
  }
  return over
}

test('a name already up moves clear of new words', async ({
  page,
}): Promise<void> => {
  // The newest bubble still on the picture: a faded one stays in the page, unseen.
  const words = '.lq-paper-content .lq-bubble >> visible=true >> nth=-1'
  // The bread lies where the narrator's newest card comes, up the left side.
  await toTheCoveredCottage(page, {
    ...COVERED,
    bread: { x: 0.1, y: 0.66, width: 0.04, height: 0.05 },
  })
  // The names move out of the way, and the words fade: motion.
  await withMotion(page)
  // Words have been told and have faded.
  await send(page, 'look')
  await expect(page.locator(words).first()).toBeVisible()
  await expect(page.locator(words)).toHaveCount(0, { timeout: 30_000 })
  await showNames(page)
  const name = page.locator('[data-area-name="bread"]')
  await expect(name).toBeVisible()
  const clear = (await name.boundingBox())!
  // New words come while the names are up.
  await send(page, 'look')
  await expect(page.locator(words).first()).toBeVisible()
  // At once: the words are never to cover a name meanwhile.
  await nextFrames(page)
  expect(await namesOver(page, words)).toEqual([])
  // The name did stand where the words now are: it had to move.
  const cover = (await page.locator(words).boundingBox())!
  expect(overlap(clear, cover)).toBe(true)
})

test('no name lies under the "Use … with" strip', async ({
  page,
}): Promise<void> => {
  await toTheCoveredCottage(page)
  await send(page, 'use lantern')
  await send(page, 'take bread')
  await expect(page.locator('[data-belt-pic="item:bread"]')).toBeVisible()
  // The bread's own name has left the picture with it (it fades out where it stood).
  await expect(page.locator('[data-area-name="bread"]')).toHaveCount(0)
  // The answer is told first: a press on the bag then would hurry it.
  await skipTelling(page)
  await page.locator('[data-belt-pic="item:bread"]').click()
  await page
    .getByRole('menu', { name: 'Bread' })
    .getByRole('menuitem', { name: /Use with/ })
    .click()
  await expect(page.locator('.lq-hand-strip')).toBeVisible()
  await showNames(page)
  await expect(page.locator('[data-area-name="hearth"]')).toBeVisible()
  await expect
    .poll(() => namesOver(page, '.lq-hand-strip'), { timeout: 2_000 })
    .toEqual([])
})

test("no name lies over a bag picture's caption", async ({
  page,
}): Promise<void> => {
  await toTheCoveredCottage(page)
  await send(page, 'use lantern')
  await send(page, 'take bread')
  await expect(page.locator('[data-belt-pic="item:bread"]')).toBeVisible()
  // The bread's own name has left the picture with it (it fades out where it stood).
  await expect(page.locator('[data-area-name="bread"]')).toHaveCount(0)
  await showNames(page)
  await expect(page.locator('[data-area-name="grandmother"]')).toBeVisible()
  await page.locator('[data-belt-pic="item:bread"]').hover()
  await expect(page.locator('.lq-belt-caption')).toBeVisible()
  await expect
    .poll(() => namesOver(page, '.lq-belt-caption'), { timeout: 2_000 })
    .toEqual([])
})
