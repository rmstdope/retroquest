/**
 * Pressing a thing on a room's picture (rq-ezpg.6): a ring of actions opens
 * round it, an action sends the command it would have typed, Escape steps back,
 * and on the smallest sideways phone the ring stays inside the picture.
 */
import {
  test,
  expect,
  enterCommand,
  type Page,
  closeTypingBox,
  showNames,
  skipTelling,
  toTheCottage,
} from './fixtures'
import { contrastRatio } from '../src/lantern/tokens'

/** Stand in the cottage with a few things placed on its picture (and `more`). */
async function toThePlacedCottage(
  page: Page,
  breadY = 0.6,
  more: Record<string, object> = {},
): Promise<void> {
  await toTheCottage(page, {
    areas: {
      hearth: { x: 0.1, y: 0.4, width: 0.15, height: 0.3 },
      bread: { x: 0.5, y: breadY, width: 0.1, height: 0.1 },
      grandmother: { x: 0.8, y: 0.3, width: 0.1, height: 0.3 },
      ...more,
    },
  })
}

/**
 * Press a thing where it is, whether or not the browser holds it "stable". A
 * forced click does not wait for the thing to be visible either, so that wait
 * is made here (rq-2ram: it failed once in CI with "Element is not visible").
 */
async function pressThing(page: Page, id: string): Promise<void> {
  const thing = page.locator(`[data-area-press="${id}"]`)
  await expect(thing).toBeVisible()
  await thing.click({ force: true })
}

test('pressing Grandmother opens a ring, and Examine sends what was typed', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toThePlacedCottage(page)
  await pressThing(page, 'grandmother')
  const ring = page.getByRole('menu', { name: 'Grandmother' })
  await expect(ring).toBeVisible()
  await expect(ring.getByRole('menuitem')).toHaveCount(5)
  await ring.getByRole('menuitem', { name: /Examine/ }).click()
  await expect(ring).toHaveCount(0)
  await expect(page.locator('.lq-story')).toContainText(
    'She has raised you since your parents went away',
  )
})

test('Tab in an open ring does nothing: it stays open with focus where it was (rq-6xdd)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toThePlacedCottage(page)
  await pressThing(page, 'grandmother')
  const ring = page.getByRole('menu', { name: 'Grandmother' })
  await expect(ring).toBeVisible()
  const focused = (): Promise<string | undefined> =>
    page.evaluate(() => document.activeElement?.textContent?.trim())
  const before = await focused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(ring).toBeVisible()
  expect(await focused()).toBe(before)
})

test('every button of the ring can be pressed: none lies under the command bar or the words', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  // The bread lies near the foot of the picture: its ring reaches the command bar.
  await toThePlacedCottage(page, 0.84)
  await pressThing(page, 'bread')
  await expect(page.getByRole('menu', { name: 'Bread' })).toBeVisible()
  const covered = await page.evaluate(
    () =>
      [...document.querySelectorAll<HTMLElement>('.lq-ring-coin')].filter(
        (coin) => {
          const r = coin.getBoundingClientRect()
          const hit = document.elementFromPoint(
            r.left + r.width / 2,
            r.top + r.height / 2,
          )
          return !hit || !coin.contains(hit)
        },
      ).length,
  )
  expect(covered).toBe(0)
})

test('A thing on the picture given focus draws no box round itself', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toThePlacedCottage(page)
  await page.mouse.move(1, 1)
  const bread = page.locator('[data-area-press="bread"]')
  await bread.focus()
  expect(await bread.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe(
    'none',
  )
})

test('Escape closes the ring and focus goes back to the thing', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toThePlacedCottage(page)
  await page.locator('[data-area-press="bread"]').focus()
  await page.keyboard.press('Enter')
  const ring = page.getByRole('menu', { name: 'Bread' })
  await expect(ring.getByRole('menuitem').first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(ring).toHaveCount(0)
  await expect(page.locator('[data-area-press="bread"]')).toBeFocused()
})

test('a thing pressed and stepped back from, the mouse still on it, is named once', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toThePlacedCottage(page)
  await pressThing(page, 'bread')
  const ring = page.getByRole('menu', { name: 'Bread' })
  await expect(ring).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(ring).toHaveCount(0)
  await expect(page.locator('[data-area-press="bread"]')).toBeFocused()
  // Focus names nothing; the one name is the pointer's.
  await expect(page.locator('.lq-area-name')).toHaveText(['Bread'])
  await expect(page.locator('[data-area-pointer]')).toHaveCount(1)
  await expect(page.locator('.lq-area-mark')).toHaveCount(0)
})

test('Take on scenery is answered as typing it would, and a person fans out the carried things under Use with…', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toThePlacedCottage(page)
  const story = page.locator('.lq-story')
  const before = (await story.innerText()).length
  await pressThing(page, 'hearth')
  const ring = page.getByRole('menu', { name: 'Hearth' })
  // Nothing is carried, so Use with… is dimmed: pressing it says why and sends nothing.
  await ring.getByRole('menuitem', { name: /Use with/ }).click()
  await expect(page.locator('.lq-ring-note')).toHaveText(
    'You have nothing to use it with yet.',
  )
  await expect(ring).toBeVisible()
  await ring.getByRole('menuitem', { name: /Take/ }).click()
  // The hearth cannot be taken: the ring stays open with Take marked, and the answer is told.
  await expect(page.locator('.lq-ring-coin.lq-ring-failed')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(ring).toHaveCount(0)
  await expect
    .poll(async () => (await story.innerText()).length)
    .toBeGreaterThan(before)
  // Take the bread by keyboard (it lies under the words): the hearth then has Use with….
  await page.locator('[data-area-press="bread"]').focus()
  await page.keyboard.press('Enter')
  const breadRing = page.getByRole('menu', { name: 'Bread' })
  await breadRing.getByRole('menuitem', { name: /Take/ }).click()
  await expect(page.locator('[data-area-press="bread"]')).toHaveCount(0)
  // The answer is told first; presses hurry it, and once told the ring opens (not under the words).
  const person = page.getByRole('menu', { name: 'Grandmother' })
  await expect(async () => {
    await pressThing(page, 'grandmother')
    await expect(person).toBeVisible({ timeout: 1000 })
  }).toPass()
  await person.getByRole('menuitem', { name: /Use with/ }).click()
  await expect(
    person.locator('.lq-ring-fan').getByRole('menuitem', { name: 'Bread' }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(person.locator('.lq-ring-fan')).toHaveCount(0)
})

test('a press on a name or mark while names are showing is a press on its thing', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toThePlacedCottage(page)
  await showNames(page)
  const name = page.locator('[data-area-name="grandmother"]')
  await expect(name).toBeVisible()
  const box = (await name.boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page.getByRole('menu', { name: 'Grandmother' })).toBeVisible()
})

test.describe('on the smallest sideways phone', () => {
  test.use({ hasTouch: true, isMobile: true })
  test('the ring of a person fits inside the picture', async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize({ width: 568, height: 320 })
    await toThePlacedCottage(page)
    await pressThing(page, 'grandmother')
    const buttons = page.locator('.lq-press-ring .lq-ring-coin')
    await expect(buttons.first()).toBeVisible()
    const stage = (await page.locator('.lq-stage').boundingBox())!
    for (const box of await buttons.evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect().toJSON()),
    )) {
      expect(box.left).toBeGreaterThanOrEqual(stage.x - 1)
      expect(box.top).toBeGreaterThanOrEqual(stage.y - 1)
      expect(box.right).toBeLessThanOrEqual(stage.x + stage.width + 1)
      expect(box.bottom).toBeLessThanOrEqual(stage.y + stage.height + 1)
    }
  })
})

test('a ring at the top edge shows its long name in full, on screen and clear of every button (rq-v29l.6)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1512, height: 806 })
  // The Faded Photograph hangs high on the wall, near the picture's top.
  await toThePlacedCottage(page, 0.6, {
    'faded-photograph': { x: 0.24, y: 0.0, width: 0.06, height: 0.08 },
  })
  await enterCommand(page, 'search')
  await closeTypingBox(page)
  const photograph = page.locator('[data-area-press="faded-photograph"]')
  await expect(photograph).toHaveCount(1)
  const goOn = page.locator(
    '.lq-arrival-card:not(.lq-arrival-fade-leave-active) .lq-arrival-hint:visible',
  )
  for (let turn = 0; turn < 8 && (await goOn.count()) > 0; turn++)
    await page.keyboard.press('Enter')
  // A press while the last card fades is the card's (rq-ir2c): wait until it has gone.
  await expect(page.locator('.lq-arrival-card')).toHaveCount(0)
  await pressThing(page, 'faded-photograph')
  await expect(
    page.getByRole('menu', { name: 'Faded Photograph' }),
  ).toBeVisible()
  const parts = await page.evaluate(() => {
    const box = (el: Element): number[] => {
      const r = el.getBoundingClientRect()
      return [r.left, r.top, r.right, r.bottom]
    }
    const name = document.querySelector('.lq-ring-name')!
    return {
      name: box(name),
      nameCut: name.scrollWidth > name.clientWidth,
      coins: [...document.querySelectorAll('.lq-ring-coin')].map(box),
      screen: [0, 0, window.innerWidth, window.innerHeight],
    }
  })
  expect(parts.nameCut).toBe(false)
  for (const part of [parts.name, ...parts.coins]) {
    expect(part[0]).toBeGreaterThanOrEqual(0)
    expect(part[1]).toBeGreaterThanOrEqual(0)
    expect(part[2]).toBeLessThanOrEqual(parts.screen[2])
    expect(part[3]).toBeLessThanOrEqual(parts.screen[3])
  }
  // A button is round: it covers the name where its circle meets the name's box.
  for (const coin of parts.coins) {
    const r = (coin[2] - coin[0]) / 2
    const c = { x: coin[0] + r, y: coin[1] + r }
    const near = {
      x: Math.max(parts.name[0], Math.min(c.x, parts.name[2])),
      y: Math.max(parts.name[1], Math.min(c.y, parts.name[3])),
    }
    expect(Math.hypot(c.x - near.x, c.y - near.y)).toBeGreaterThanOrEqual(r)
  }
})

test('a press the game refuses keeps the ring open, marks its button red, and says why (rq-doxb)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toThePlacedCottage(page)
  await pressThing(page, 'hearth')
  const ring = page.getByRole('menu', { name: 'Hearth' })
  await expect(ring).toBeVisible()
  await ring.getByRole('menuitem', { name: /Take/ }).click()
  // The hearth cannot be taken: the ring comes back on it, Take marked red, and the reason beneath.
  await expect(page.getByRole('menu', { name: 'Hearth' })).toBeVisible()
  await expect(page.locator('.lq-ring-coin.lq-ring-failed')).toHaveAttribute(
    'data-ring-action',
    'take',
  )
  await expect(page.locator('.lq-ring-note')).toContainText("You can't take")
})

test("a belt ring's reason line stands above the belt, clear of its pictures and its Hide button (rq-te96)", async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toThePlacedCottage(page)
  // A lit lantern carried on the belt: Use on it again is refused, with a reason.
  await enterCommand(page, 'use lantern')
  await enterCommand(page, 'take lantern')
  await skipTelling(page)
  await closeTypingBox(page)
  await page
    .getByRole('region', { name: 'Bag and spells' })
    .getByRole('button', { name: /Lantern/i })
    .click()
  const ring = page.getByRole('menu', { name: /Lantern/i })
  await expect(ring).toBeVisible()
  await ring.getByRole('menuitem', { name: /^Use$/ }).click()
  await expect(page.locator('.lq-ring-coin.lq-ring-failed')).toHaveAttribute(
    'data-ring-action',
    'use',
  )
  const note = page.locator('.lq-ring-note')
  await expect(note).toContainText('already lit')
  const hide = page.getByRole('button', { name: '▾ Hide' })
  await expect(hide).toBeVisible()
  const below = await page.evaluate(() =>
    Math.min(
      ...[...document.querySelectorAll('.lq-belt, .lq-words-hide')].map(
        (el) => el.getBoundingClientRect().top,
      ),
    ),
  )
  const box = await note.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.y + box!.height).toBeLessThanOrEqual(below)
  await page.screenshot({ path: 'test-results/belt-ring-note.png' })
})

/** A computed `rgb(…)` colour as `#rrggbb`. */
function hex(css: string): string {
  const [r, g, b] = (css.match(/[\d.]+/g) ?? []).map(Number)
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`
}

test('a dimmed disc reads at 4.5:1 against its stone, and its word against its shadow (rq-pye9)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toThePlacedCottage(page)
  await pressThing(page, 'hearth')
  const ring = page.getByRole('menu', { name: 'Hearth' })
  // Nothing is carried and no spell is known: Use with… and Cast on… are dimmed.
  const dimmed = ring.locator('.lq-ring-coin.lq-ring-empty')
  await expect(dimmed).toHaveCount(2)
  const glyphs: string[] = []
  for (const disc of await dimmed.all()) {
    // Dimmed by colour, not by fading: a faded disc lets the picture through.
    await expect(disc).toHaveCSS('opacity', '1')
    const glyph = hex(await disc.evaluate((el) => getComputedStyle(el).color))
    const word = hex(
      await disc
        .locator('.lq-ring-word')
        .evaluate((el) => getComputedStyle(el).color),
    )
    // The stone runs from #1a1f25 to its lightest highlight, #3a4048.
    for (const stone of ['#3a4048', '#1a1f25'])
      expect(contrastRatio(glyph, stone), stone).toBeGreaterThanOrEqual(4.5)
    // The word sits on the picture over a black shadow.
    expect(contrastRatio(word, '#000000')).toBeGreaterThanOrEqual(4.5)
    glyphs.push(glyph)
  }
  // It still reads as dimmed beside a live disc.
  const live = ring.locator('.lq-ring-coin:not(.lq-ring-empty)').first()
  const liveGlyph = hex(await live.evaluate((el) => getComputedStyle(el).color))
  for (const glyph of glyphs) expect(liveGlyph).not.toBe(glyph)

  // With the bread carried, Grandmother's Use with… fans out; Cast on…, still empty, does not fade.
  await page.keyboard.press('Escape')
  await page.locator('[data-area-press="bread"]').focus()
  await page.keyboard.press('Enter')
  await page
    .getByRole('menu', { name: 'Bread' })
    .getByRole('menuitem', { name: /Take/ })
    .click()
  await expect(page.locator('[data-area-press="bread"]')).toHaveCount(0)
  const person = page.getByRole('menu', { name: 'Grandmother' })
  await expect(async () => {
    await pressThing(page, 'grandmother')
    await expect(person).toBeVisible({ timeout: 1000 })
  }).toPass()
  await person.getByRole('menuitem', { name: /Use with/ }).click()
  await expect(person.locator('.lq-ring-fan')).toBeVisible()
  const castOn = person.locator('.lq-ring-coin.lq-ring-empty.lq-ring-dim')
  await expect(castOn).toHaveCount(1)
  await expect(castOn).toHaveCSS('opacity', '1')
})

/** Relative luminance of a `#rrggbb` colour (WCAG 2.x), from its contrast with black. */
function luminance(colour: string): number {
  return contrastRatio(colour, '#000000') * 0.05 - 0.05
}

/** `top` laid over `under` at `alpha`, as a faded disc shows it. */
function over(top: string, under: string, alpha: number): string {
  const channels = (colour: string): number[] =>
    [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16))
  const [a, b] = [channels(top), channels(under)]
  return `#${a
    .map((c, i) =>
      Math.round(alpha * c + (1 - alpha) * b[i])
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

test('with a fan open, an empty disc reads no brighter than a faded live disc, still at 4.5:1 (rq-ld71)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toThePlacedCottage(page)
  await page.locator('[data-area-press="bread"]').focus()
  await page.keyboard.press('Enter')
  await page
    .getByRole('menu', { name: 'Bread' })
    .getByRole('menuitem', { name: /Take/ })
    .click()
  await expect(page.locator('[data-area-press="bread"]')).toHaveCount(0)
  const person = page.getByRole('menu', { name: 'Grandmother' })
  await expect(async () => {
    await pressThing(page, 'grandmother')
    await expect(person).toBeVisible({ timeout: 1000 })
  }).toPass()
  await person.getByRole('menuitem', { name: /Use with/ }).click()
  await expect(person.locator('.lq-ring-fan')).toBeVisible()

  const empty = person.locator('.lq-ring-coin.lq-ring-empty.lq-ring-dim')
  const live = person
    .locator('.lq-ring-coin.lq-ring-dim:not(.lq-ring-empty)')
    .first()
  await expect(empty).toHaveCount(1)
  await expect(live).toHaveCSS('opacity', '0.55')
  const colours = async (
    disc: typeof empty,
  ): Promise<{ glyph: string; word: string; rim: string; stone: string }> => ({
    ...(await disc.evaluate((el) => {
      const style = getComputedStyle(el)
      return {
        glyph: style.color,
        rim: style.borderTopColor,
        stone: style.backgroundColor,
      }
    })),
    word: await disc
      .locator('.lq-ring-word')
      .evaluate((el) => getComputedStyle(el).color),
  })
  const raw = await colours(empty)
  const mine = {
    glyph: hex(raw.glyph),
    word: hex(raw.word),
    rim: hex(raw.rim),
    stone: hex(raw.stone),
  }
  const theirs = await colours(live)

  // Still readable: the glyph against its own flat stone (no lit highlight),
  // the word against its shadow.
  await expect(empty).toHaveCSS('background-image', 'none')
  expect(mine.stone).toBe('#1a1f25')
  expect(contrastRatio(mine.glyph, mine.stone)).toBeGreaterThanOrEqual(4.5)
  expect(contrastRatio(mine.word, '#000000')).toBeGreaterThanOrEqual(4.5)
  // No brighter than the faded live disc, seen over its lit stone and its word's shadow.
  const lit = '#3a4048'
  expect(luminance(mine.glyph)).toBeLessThanOrEqual(
    luminance(over(hex(theirs.glyph), lit, 0.55)),
  )
  expect(luminance(mine.rim)).toBeLessThanOrEqual(
    luminance(over(hex(theirs.rim), lit, 0.55)),
  )
  expect(luminance(mine.word)).toBeLessThanOrEqual(
    luminance(over(hex(theirs.word), '#000000', 0.55)),
  )
  await page.screenshot({ path: 'test-results/fan-empty-disc.png' })
})

/**
 * The narrowest widths the agreed drawing shows (docs/ui/rq-o6lp-narrow.html).
 * A touch phone held upright is asked to turn on its side, so these widths are
 * a narrow window; the picture is cropped to its middle third there, so the
 * things stand at the edges of that third.
 */
for (const width of [280, 320]) {
  test(`at ${width} pixels wide a ring pressed at either edge keeps its 62 pixel discs, every one on screen (rq-lrmj)`, async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize({ width, height: 640 })
    await toThePlacedCottage(page, 0.6, {
      hearth: { x: 0.375, y: 0.4, width: 0.02, height: 0.2 },
      grandmother: { x: 0.6, y: 0.3, width: 0.02, height: 0.3 },
    })
    const stage = (await page.locator('.lq-stage').boundingBox())!
    for (const [id, name, side] of [
      ['hearth', 'Hearth', 'left'],
      ['grandmother', 'Grandmother', 'right'],
    ]) {
      const thing = page.locator(`[data-area-press="${id}"]`)
      // The thing stands near its edge, so the ring must slide inward to fit.
      const at = (await thing.boundingBox())!
      const gap =
        side === 'left'
          ? at.x - stage.x
          : stage.x + stage.width - (at.x + at.width)
      expect(gap, id).toBeLessThan(60)
      // Words may lie over the picture this narrow: the thing is opened by its key.
      await thing.focus()
      await page.keyboard.press('Enter')
      const ring = page.getByRole('menu', { name })
      await expect(ring).toBeVisible()
      const boxes = await ring
        .locator('.lq-ring-coin')
        .evaluateAll((els) =>
          els.map((el) => el.getBoundingClientRect().toJSON()),
        )
      expect(boxes.length).toBeGreaterThan(0)
      for (const box of boxes) {
        expect(box.width, id).toBeCloseTo(62, 0)
        expect(box.height, id).toBeCloseTo(62, 0)
        expect(box.left, id).toBeGreaterThanOrEqual(Math.max(0, stage.x) - 1)
        expect(box.top, id).toBeGreaterThanOrEqual(Math.max(0, stage.y) - 1)
        expect(box.right, id).toBeLessThanOrEqual(
          Math.min(width, stage.x + stage.width) + 1,
        )
        expect(box.bottom, id).toBeLessThanOrEqual(
          Math.min(640, stage.y + stage.height) + 1,
        )
      }
      await page.keyboard.press('Escape')
      await expect(ring).toHaveCount(0)
    }
  })
}
