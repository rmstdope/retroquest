/**
 * The belt of pictures (rq-ezpg.8): the carried things lie along the foot of
 * the room's picture, a press on one opens its ring, Use with… takes
 * it in hand with a strip saying so, and the next press on a thing sends the
 * command typed. Cancel and Escape put it down; B goes to the belt.
 */
import {
  test,
  expect,
  type Page,
  toTheCottage,
  skipTelling,
  withMotion,
  enterCommand,
  closeTypingBox,
  keepWords,
  sendToGame,
} from './fixtures'
import { ACT1_GOLDEN } from '../src/act1/Act1GoldenPath'
import { ARRIVAL_CLEAR_AFTER_MS } from '../src/lantern/stageArrival'

/** Stand in the cottage with a few things placed on its picture (and `more`), the bread taken. */
async function toTheCottageWithBread(
  page: Page,
  more: Record<string, object> = {},
): Promise<void> {
  await toTheCottage(page, {
    areas: {
      hearth: { x: 0.1, y: 0.2, width: 0.15, height: 0.3 },
      bread: { x: 0.5, y: 0.3, width: 0.1, height: 0.1 },
      grandmother: { x: 0.8, y: 0.2, width: 0.1, height: 0.3 },
      ...more,
    },
  })
  await takeTheBread(page)
}

/** Take the bread by its ring, then let the answer be told. */
async function takeTheBread(page: Page): Promise<void> {
  const take = page
    .getByRole('menu', { name: 'Bread' })
    .getByRole('menuitem', { name: /Take/ })
  // A press while words are still being told opens nothing, and words may
  // still be coming when the walk ends: press until the ring takes (rq-0upf).
  await expect(async () => {
    await page.locator('[data-area-press="bread"]').focus()
    await page.keyboard.press('Enter')
    await take.click({ timeout: 1000 })
  }).toPass()
  await expect(page.locator('[data-belt-pic="item:bread"]')).toBeVisible()
  await skipTelling(page)
}

test('taking the bread waits out words still being told (rq-0upf)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 540 })
  await toTheCottage(page, {
    areas: { bread: { x: 0.5, y: 0.3, width: 0.1, height: 0.1 } },
  })
  // A press on a thing while words are told opens nothing: a talk's lines
  // come one reading pause after another, so some are still to come.
  await enterCommand(page, 'talk to grandmother')
  await closeTypingBox(page)
  await takeTheBread(page)
})

test('a carried thing is used on a person from the belt: ring, hand, press', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toTheCottageWithBread(page)
  const story = page.locator('.lq-story')
  await page.locator('[data-belt-pic="item:bread"]').click()
  const ring = page.getByRole('menu', { name: 'Bread' })
  await expect(ring).toBeVisible()
  await ring.getByRole('menuitem', { name: /Use with/ }).click()
  await expect(ring).toHaveCount(0)
  const strip = page.getByRole('status').filter({ hasText: 'Use Bread with…' })
  await expect(strip).toBeVisible()
  await expect(strip.getByRole('button', { name: '✕ Cancel' })).toBeVisible()
  await page.screenshot({ path: 'test-results/belt-laptop-in-hand.png' })
  const before = (await story.innerText()).length
  await page.locator('[data-area-press="grandmother"]').click({ force: true })
  await expect(strip).toHaveCount(0)
  await expect
    .poll(async () => (await story.innerText()).length)
    .toBeGreaterThan(before)
  // The game's own answer, as typing `use bread with grandmother` gives it.
  await expect(story).toContainText('Grandmother turns it over in her hands')
})

test('a thing dragged from the bag onto a person is used on her; a drop on nothing sends nothing and the picture goes home (rq-v29l.17)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toTheCottageWithBread(page)
  // The copy dragged flies home: motion.
  await withMotion(page)
  const story = page.locator('.lq-story')
  const bread = page.locator('[data-belt-pic="item:bread"]')
  const pocket = await bread.boundingBox()
  const person = await page
    .locator('[data-area-press="grandmother"]')
    .boundingBox()
  if (!pocket || !person) throw new Error('the bread or Grandmother is missing')
  const from = {
    x: pocket.x + pocket.width / 2,
    y: pocket.y + pocket.height / 2,
  }
  const to = { x: person.x + person.width / 2, y: person.y + person.height / 2 }
  const pill = page.locator('[data-drag-pill]')
  // Let go over the empty picture: nothing is sent, the pill and the copy are gone, the wheel stays shut.
  const told = (await story.innerText()).length
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 40, from.y - 40, { steps: 4 })
  await expect(pill).toHaveText('Use Bread with…')
  await page.mouse.move(to.x - person.width, to.y + person.height, { steps: 4 })
  await page.mouse.up()
  await expect(page.locator('[data-drag-ghost]')).toHaveCount(0)
  await expect(page.getByRole('menu', { name: 'Bread' })).toHaveCount(0)
  await expect(story).not.toContainText('Grandmother turns it over')
  expect((await story.innerText()).length).toBe(told)
  // Dragged onto her, it is used as typing `use bread with grandmother` would.
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 40, from.y - 40, { steps: 4 })
  await page.mouse.move(to.x, to.y, { steps: 6 })
  await expect(pill).toHaveText('Use Bread with Grandmother')
  await page.mouse.up()
  await expect(story).toContainText('Grandmother turns it over in her hands')
})

test('a press on the belt opens no ring of a thing lying under it, and a press on a picture opens its own (rq-v29l.5)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1512, height: 806 })
  // As the Riverbank's reeds: a thing across the picture's foot-left corner, its mark low on it.
  await toTheCottageWithBread(page, {
    hearth: {
      x: 0,
      y: 0.575926,
      width: 0.300521,
      height: 0.424074,
      mark: { x: 0.067708, y: 0.781481 },
    },
  })
  const bread = page.locator('[data-belt-pic="item:bread"]')
  const pocket = await bread.boundingBox()
  if (!pocket) throw new Error('the bread has no picture on the belt')
  // The leather just under the pocket and just beside it, where a press meant for the bread lands as often as not.
  for (const at of [
    { x: pocket.x + pocket.width / 2, y: pocket.y + pocket.height + 4 },
    { x: pocket.x + pocket.width + 3, y: pocket.y + pocket.height / 2 },
  ]) {
    await page.mouse.click(at.x, at.y)
    await expect(page.getByRole('menu', { name: 'Hearth' })).toHaveCount(0)
    // A pocket still swelling from the bread's landing may take the press itself: put its ring away.
    if ((await page.getByRole('menu').count()) > 0) {
      await page.keyboard.press('Escape')
      await expect(page.getByRole('menu')).toHaveCount(0)
    }
  }
  await bread.click()
  await expect(page.getByRole('menu', { name: 'Bread' })).toBeVisible()
  await expect(page.getByRole('menu')).toHaveCount(1)
})

test('the No match line of the typing box lies over the belt, not under its labels (rq-su6c)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toTheCottageWithBread(page)
  // A full bag, so the belt's pictures and their names run under the typing box.
  await page.evaluate(() => {
    type Root = {
      __vue_app__: {
        config: {
          globalProperties: {
            $pinia: { state: { value: { game: { rawInventory: unknown } } } }
          }
        }
      }
    }
    const app = (document.querySelector('#app') as unknown as Root).__vue_app__
    const store = app.config.globalProperties.$pinia.state.value.game
    store.rawInventory = [
      'Bread',
      'Rusty Trowel',
      'Egg',
      'Feather',
      'Lantern',
      'Rope',
      'Old Key',
      'Herbs',
      'Candle',
      'Coin',
    ].map((name) => ({ name, description: `A ${name}.` }))
  })
  await expect(page.locator('[data-belt-pic]')).toHaveCount(10)
  await page.keyboard.press('F1')
  const input = page.getByLabel('Command', { exact: true })
  await input.fill('xyzzy')
  const none = page.getByRole('option', { name: 'No match for “xyzzy”' })
  await expect(none).toBeVisible()
  // Wherever a picture of the belt lies under the line, the line is what a look there meets.
  const covered = await none.evaluate((el) => {
    const line = el.getBoundingClientRect()
    const under: string[] = []
    for (const pic of document.querySelectorAll('[data-belt-pic]')) {
      const box = pic.getBoundingClientRect()
      const left = Math.max(line.left, box.left)
      const right = Math.min(line.right, box.right)
      const top = Math.max(line.top, box.top)
      const bottom = Math.min(line.bottom, box.bottom)
      if (left >= right || top >= bottom) continue
      const hit = document.elementFromPoint(
        (left + right) / 2,
        (top + bottom) / 2,
      )
      under.push(
        `${pic.getAttribute('data-belt-pic')}:${hit !== null && el.contains(hit)}`,
      )
    }
    return under
  })
  expect(
    covered.length,
    'pictures of the belt lie under the line',
  ).toBeGreaterThan(0)
  expect(covered.filter((entry) => entry.endsWith(':false'))).toEqual([])
})

for (const width of [390, 500]) {
  test(`at ${width}px the No match line shows the whole word typed, over the belt (rq-6ga3)`, async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize({ width, height: 757 })
    await toTheCottageWithBread(page)
    await page.keyboard.press('F1')
    const input = page.getByLabel('Command', { exact: true })
    await input.fill('quests')
    const none = page.getByRole('option', { name: 'No match for “quests”' })
    await expect(none).toBeVisible()
    // Nothing of the line is cut off: its text fits the box it is drawn in.
    const clipped = await none.evaluate(
      (el) =>
        el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight,
    )
    expect(clipped, 'the line is cut off').toBe(false)
    // And it is still what a look at its middle meets, not the belt below.
    const onTop = await none.evaluate((el) => {
      const box = el.getBoundingClientRect()
      const hit = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      )
      return hit !== null && el.contains(hit)
    })
    expect(onTop, 'the line is on top').toBe(true)
  })
}

test('at 390px the word list spans the typing box and No match takes at most two lines (rq-ttg0)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 390, height: 757 })
  await toTheCottageWithBread(page)
  await page.keyboard.press('F1')
  await page.getByLabel('Command', { exact: true }).fill('quests')
  const none = page.getByRole('option', { name: 'No match for “quests”' })
  await expect(none).toBeVisible()
  const list = page.getByRole('listbox', { name: 'Matching words' })
  const box = page.getByRole('form', { name: 'Typing box' })
  const listBox = await list.boundingBox()
  const formBox = await box.boundingBox()
  if (!listBox || !formBox) throw new Error('list or box not drawn')
  expect(Math.abs(listBox.x - formBox.x)).toBeLessThanOrEqual(2)
  expect(Math.abs(listBox.width - formBox.width)).toBeLessThanOrEqual(2) // the box border
  // Two 20px lines and 10px padding above and below.
  const lineBox = await none.boundingBox()
  expect(lineBox?.height ?? 999).toBeLessThanOrEqual(60)
})

test('at 1280px the word list stays as wide as the text field, narrower than the box (rq-ttg0)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 757 })
  await toTheCottageWithBread(page)
  await page.keyboard.press('F1')
  await page.getByLabel('Command', { exact: true }).fill('quests')
  const list = page.getByRole('listbox', { name: 'Matching words' })
  await expect(list).toBeVisible()
  const listBox = await list.boundingBox()
  const formBox = await page
    .getByRole('form', { name: 'Typing box' })
    .boundingBox()
  if (!listBox || !formBox) throw new Error('list or box not drawn')
  expect(listBox.width).toBeLessThan(formBox.width - 20)
})

test('Cancel and Escape put the thing down and send nothing', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toTheCottageWithBread(page)
  const story = page.locator('.lq-story')
  const before = (await story.innerText()).length
  for (const putDown of ['cancel', 'escape']) {
    await page.locator('[data-belt-pic="item:bread"]').click()
    await page
      .getByRole('menu', { name: 'Bread' })
      .getByRole('menuitem', { name: /Use with/ })
      .click()
    const strip = page
      .getByRole('status')
      .filter({ hasText: 'Use Bread with…' })
    await expect(strip).toBeVisible()
    if (putDown === 'cancel')
      await strip.getByRole('button', { name: '✕ Cancel' }).click()
    else await page.keyboard.press('Escape')
    await expect(strip).toHaveCount(0)
  }
  expect((await story.innerText()).length).toBe(before)
})

/** The caption of the picture reached lies just above the bag; its layer stands over the story words. */
async function expectCaptionClear(page: Page): Promise<void> {
  const caption = page.locator('.lq-belt-caption')
  await expect(caption).toBeVisible()
  // The caption is the topmost thing at its centre (hit-testable only for this check).
  expect(
    await caption.evaluate((el) => {
      el.style.pointerEvents = 'auto'
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2,
      )
      el.style.pointerEvents = ''
      return !!top && el.contains(top)
    }),
  ).toBe(true)
  const cap = (await caption.boundingBox())!
  const bag = (await page.locator('.lq-belt').boundingBox())!
  expect(cap.y + cap.height).toBeLessThanOrEqual(bag.y + 1)
}

for (const size of [
  { width: 1280, height: 800 },
  { width: 500, height: 757 },
]) {
  test(`the caption clears the bag and the words at ${size.width}x${size.height}`, async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize(size)
    await toTheCottageWithBread(page)
    await page.keyboard.press('b')
    await expectCaptionClear(page)
  })
}

/**
 * What of the words on the picture the caption covers, and whether the newest
 * line of speech is whole in its column.
 */
async function wordsUnderCaption(
  page: Page,
): Promise<{ covered: string[]; newestWhole: boolean }> {
  return page.evaluate(() => {
    const cap = document
      .querySelector('.lq-belt-caption')!
      .getBoundingClientRect()
    const covered: string[] = []
    for (const box of document.querySelectorAll('.lq-thread, .lq-story')) {
      const pane = box.getBoundingClientRect()
      const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const node = walker.currentNode
        if (node.parentElement!.closest('.lq-sr-only')) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const r of range.getClientRects()) {
          const top = Math.max(r.top, pane.top)
          const bottom = Math.min(r.bottom, pane.bottom)
          if (
            bottom > top &&
            top < cap.bottom &&
            bottom > cap.top &&
            r.left < cap.right &&
            r.right > cap.left
          )
            covered.push(node.textContent ?? '')
        }
      }
    }
    const lines = document.querySelectorAll('[data-testid="speech-line"]')
    const newest = lines[lines.length - 1]!
    const line = newest.getBoundingClientRect()
    const column = newest
      .closest('.lq-thread, .lq-story')!
      .getBoundingClientRect()
    return { covered, newestWhole: line.bottom <= column.bottom + 1 }
  })
}

// Two sides; one column in a laptop window too narrow for two; a low one, where the words fill their column.
for (const size of [
  { width: 1512, height: 862 },
  { width: 1060, height: 800 },
  { width: 1280, height: 580 },
  { width: 500, height: 757 },
]) {
  test(`the caption of a thing in the bag covers no word being said at ${size.width}x${size.height} (rq-j2kt)`, async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize(size)
    await toTheCottageWithBread(page)
    await keepWords(page)
    await enterCommand(page, 'talk to grandmother')
    await page.keyboard.press('F1')
    await skipTelling(page)
    await expect(page.getByTestId('speech-line').last()).toBeVisible()
    await page.locator('[data-belt-pic="item:bread"]').hover()
    await expect(page.locator('.lq-belt-caption')).toContainText('Bread')
    await expect
      .poll(() => wordsUnderCaption(page))
      .toEqual({ covered: [], newestWhole: true })

    // The press opens the bread's ring, which lifts the caption higher.
    await page.locator('[data-belt-pic="item:bread"]').click()
    await expect(page.getByRole('menu', { name: 'Bread' })).toBeVisible()
    await expect
      .poll(async () => (await wordsUnderCaption(page)).covered)
      .toEqual([])
  })
}

/** Push a further first-visit arrival into the turns, as entering a new room would, with a few lines of words. */
async function pushArrival(page: Page): Promise<void> {
  await page.evaluate(() => {
    const app = (
      document.querySelector('#app') as unknown as {
        __vue_app__: {
          config: {
            globalProperties: {
              $pinia: { state: { value: { game: { turns: unknown[] } } } }
            }
          }
        }
      }
    ).__vue_app__
    app.config.globalProperties.$pinia.state.value.game.turns.push({
      id: 999,
      command: null,
      text: '',
      room: 'Nowhere',
      description: { moved: true, firstVisit: true },
      gained: [],
      lost: [],
      narrate: true,
      arrival: {
        room: 'Nowhere',
        description:
          'A low room with a long story to tell. The beams are black with age. ' +
          'Dust hangs in the light of the window. Something small stirs in the corner.',
        characters: [],
        items: [],
        exits: {},
      },
    })
  })
}

for (const [size, typing, giveWay] of [
  [{ width: 1280, height: 580 }, false, false],
  [{ width: 1060, height: 800 }, false, false],
  [{ width: 1060, height: 800 }, true, false],
  // No room for the words above the caption here: they give way (rq-bsd8).
  [{ width: 1280, height: 580 }, true, true],
  // The short layout (rq-8zp4): there is no room above the caption, so the words give way, box closed or open.
  [{ width: 1280, height: 540 }, false, true],
  [{ width: 1280, height: 540 }, true, true],
  // The low window (under 520px high) reads the foot too (rq-3ex7).
  [{ width: 1280, height: 510 }, false, true],
] as const) {
  test(`the caption of a thing in the bag covers none of the room's opening words at ${size.width}x${size.height}${typing ? ' with the typing box open' : ''} (rq-0urm, rq-bsd8)`, async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize(size)
    await toTheCottageWithBread(page)
    // Keep the arrival up while it is looked at: its clearing timer (1500 ms) never comes due (other 1500 ms timers go too; the test reads only geometry).
    await page.evaluate((clearAfter) => {
      const own = window.setTimeout
      window.setTimeout = ((handler: TimerHandler, ms?: number, ...args) =>
        ms === clearAfter
          ? 0
          : own(handler, ms, ...args)) as typeof window.setTimeout
    }, ARRIVAL_CLEAR_AFTER_MS)
    if (typing) await page.keyboard.press('F1')
    await pushArrival(page)
    await expect(
      page.locator('[data-testid="arrival-on-picture"] .lq-arrival-card'),
    ).toHaveCount(1)
    await page.locator('[data-belt-pic="item:bread"]').click()
    await expect(page.getByRole('menu', { name: 'Bread' })).toBeVisible()
    await expect(page.locator('.lq-belt-caption')).toContainText('Bread')
    await page.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    )
    expect(
      await page.evaluate((mayGiveWay) => {
        const cap = document
          .querySelector('.lq-belt-caption')!
          .getBoundingClientRect()
        const covered: string[] = []
        const box = document.querySelector(
          '[data-testid="arrival-on-picture"] .lq-arrival-card',
        )
        if (!box) return ['no arrival card']
        let words = 0
        for (const line of box.querySelectorAll(
          '.lq-room-head, .lq-arrival-line',
        )) {
          const r = line.getBoundingClientRect()
          if (r.height === 0) continue
          words++
          // Words that have given way (faded out) cover nothing, but only where there is no room for them.
          if (getComputedStyle(box).opacity === '0') {
            if (mayGiveWay) continue
            covered.push(`faded: ${line.textContent ?? ''}`)
            continue
          }
          if (
            r.top < cap.bottom &&
            r.bottom > cap.top &&
            r.left < cap.right &&
            r.right > cap.left
          )
            covered.push(line.textContent ?? '')
        }
        // A sentinel until the words are on the picture, so a missing card never passes.
        return words > 0 ? covered : ['no arrival words']
      }, giveWay),
    ).toEqual([])
  })
}

test('opening the typing box under a bag ring leaves the words clear of the caption (rq-3ex7)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1060, height: 800 })
  await toTheCottageWithBread(page)
  await keepWords(page)
  await enterCommand(page, 'talk to grandmother')
  await page.keyboard.press('F1')
  await skipTelling(page)
  await expect(page.getByTestId('speech-line').last()).toBeVisible()
  // The typing box is away: open the ring, then bring the box up under it.
  await expect(page.locator('.lq-stage-box')).toHaveCount(0)
  await page.locator('[data-belt-pic="item:bread"]').click()
  await expect(page.getByRole('menu', { name: 'Bread' })).toBeVisible()
  await page.keyboard.press('F1')
  await expect(page.locator('.lq-stage-box')).toBeVisible()
  await expect(page.locator('.lq-belt-caption')).toContainText('Bread')
  // The caption stays over the ring and covers no word.
  await expect
    .poll(async () => (await wordsUnderCaption(page)).covered)
    .toEqual([])
  await expectCaptionClear(page)
})

test('the caption does not lie over the buttons of a ring opened from the belt', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 500, height: 757 })
  await toTheCottageWithBread(page)
  await page.locator('[data-belt-pic="item:bread"]').click()
  await expect(page.getByRole('menu', { name: 'Bread' })).toBeVisible()
  const covered = await page.evaluate(() => {
    const caption = document.querySelector<HTMLElement>('.lq-belt-caption')
    if (!caption) return -1
    caption.style.pointerEvents = 'auto'
    const count = [...document.querySelectorAll('.lq-ring-coin')].filter(
      (coin) => {
        const r = coin.getBoundingClientRect()
        const hit = document.elementFromPoint(
          r.left + r.width / 2,
          r.top + r.height / 2,
        )
        return !hit || !coin.contains(hit)
      },
    ).length
    caption.style.pointerEvents = ''
    return count
  })
  expect(covered).toBe(0)
})

test('B goes to the belt, the belt can be put away and is remembered across a reload', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toTheCottageWithBread(page)
  await page.keyboard.press('b')
  await expect(page.locator('[data-belt-pic="item:bread"]')).toBeFocused()
  await expect(page.locator('.lq-belt-caption')).toContainText('Bread')
  await expectCaptionClear(page)
  await expect(
    page.getByRole('button', { name: 'Put the belt away' }),
  ).toHaveCount(0)
  // The lit stud folds the strap away into its tab.
  await page.locator('[data-belt-switch="bag"]').click()
  await expect(page.locator('[data-belt-pic="item:bread"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Bag' })).toBeVisible()
  const kept = await page.evaluate(() =>
    localStorage.getItem('retroquest_belt'),
  )
  expect(JSON.parse(kept ?? '{}').away).toBe(true)
})

test.describe('on a phone held sideways', () => {
  test.use({ hasTouch: true, isMobile: true })
  test('the belt stands at the picture foot from its left edge, with no names beneath', async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize({ width: 568, height: 320 })
    await toTheCottageWithBread(page)
    const pic = page.locator('[data-belt-pic="item:bread"]')
    await expect(pic).toBeVisible()
    await expect(page.locator('.lq-belt-name')).toHaveCount(0)
    await page.screenshot({ path: 'test-results/belt-sideways.png' })
    const box = (await pic.boundingBox())!
    const stage = (await page.locator('.lq-stage').boundingBox())!
    expect(await page.locator('.lq-dock').count()).toBe(0)
    expect(box.x).toBeGreaterThanOrEqual(stage.x)
    expect(box.y + box.height).toBeLessThanOrEqual(stage.y + stage.height + 1)
  })
})

test('a thing whose picture has been made shows it in place of its letter', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await toTheCottageWithBread(page)
  const bread = page.locator('[data-belt-pic="item:bread"]')
  // The suite answers every picture file with a picture, as if the studio had made them all.
  await expect(bread.locator('img')).toHaveAttribute(
    'src',
    /images\/generated\/item-bread\.png$/,
  )
  await expect(bread.locator('.lq-belt-letter')).toHaveCount(0)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`an empty list is tooled into the leather, the same in both themes (${colorScheme})`, async ({
    page,
  }): Promise<void> => {
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width: 1280, height: 800 })
    await toTheCottageWithBread(page)
    await page.getByRole('button', { name: 'Spells' }).click()
    await expect(page.locator('.lq-belt-pic')).toHaveCount(0)
    const empty = page.locator('.lq-belt-empty')
    await expect(empty).toHaveText('You know no spells yet.')
    // The leather and the lettering on it are fixed, so a bright painting cannot wash them out.
    const style = await empty.evaluate((el) => {
      const computed = getComputedStyle(el)
      const bar = getComputedStyle(el.closest('.lq-belt-bar')!)
      return {
        colour: computed.color,
        italic: computed.fontStyle,
        leather: bar.backgroundImage,
      }
    })
    expect(style.colour).toBe('rgb(240, 217, 168)')
    expect(style.italic).toBe('italic')
    expect(style.leather).toContain('linear-gradient')
  })
}

test('a ring opened on the belt lies beside its picture, clear of its caption, with its name in full (rq-v29l.6)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1512, height: 806 })
  await toTheCottageWithBread(page)
  // A laptop, then a narrow window where the caption spans the belt.
  for (const size of [
    { width: 1512, height: 806 },
    { width: 500, height: 757 },
  ])
    await ringBesideItsPicture(page, size)
})

/** Open the bread's ring on the belt at `size` and check it against its picture and caption. */
async function ringBesideItsPicture(
  page: Page,
  size: { width: number; height: number },
): Promise<void> {
  await page.setViewportSize(size)
  const pocket = page.locator('[data-belt-pic="item:bread"]')
  await pocket.click()
  await expect(page.getByRole('menu', { name: 'Bread' })).toBeVisible()
  await expect(page.locator('.lq-belt-caption')).toBeVisible()
  const boxes = await page.evaluate(() => {
    const box = (el: Element): number[] => {
      const r = el.getBoundingClientRect()
      return [r.left, r.top, r.right, r.bottom]
    }
    const name = document.querySelector('.lq-ring-name')!
    return {
      caption: box(document.querySelector('.lq-belt-caption')!),
      name: box(name),
      nameCut: name.scrollWidth > name.clientWidth,
      coins: [...document.querySelectorAll('.lq-ring-coin')].map(box),
      pocket: box(document.querySelector('[data-belt-pic="item:bread"]')!),
    }
  })
  const meet = (a: number[], b: number[]): boolean =>
    a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]
  expect(boxes.nameCut).toBe(false)
  for (const part of [boxes.name, ...boxes.coins])
    expect(meet(part, boxes.caption)).toBe(false)
  const middle = {
    x: (boxes.pocket[0] + boxes.pocket[2]) / 2,
    y: (boxes.pocket[1] + boxes.pocket[3]) / 2,
  }
  for (const coin of boxes.coins)
    expect(
      Math.hypot(
        (coin[0] + coin[2]) / 2 - middle.x,
        (coin[1] + coin[3]) / 2 - middle.y,
      ),
    ).toBeGreaterThan((coin[2] - coin[0]) / 2)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu', { name: 'Bread' })).toHaveCount(0)
}

// Three actions before a spell is known, four once one is; wide, laptop, narrow, low.
for (const size of [
  { width: 1512, height: 806 },
  { width: 1280, height: 580 },
  { width: 1060, height: 800 },
  { width: 500, height: 757 },
]) {
  for (const spells of [[], ['Revive']]) {
    test(`no action or label of a ring opened from the bag lies on the bag, ${3 + spells.length} actions at ${size.width}x${size.height} (rq-aqlp)`, async ({
      page,
    }): Promise<void> => {
      await page.setViewportSize(size)
      await toTheCottageWithBread(page)
      await page.evaluate((known) => {
        const root = document.querySelector('#app') as unknown as {
          __vue_app__: {
            config: {
              globalProperties: {
                $pinia: { _s: Map<string, { spellEntries: string[] }> }
              }
            }
          }
        }
        root.__vue_app__.config.globalProperties.$pinia._s.get(
          'game',
        )!.spellEntries = known
      }, spells)
      await page.locator('[data-belt-pic="item:bread"]').click()
      const ring = page.getByRole('menu', { name: 'Bread' })
      await expect(ring.getByRole('menuitem')).toHaveCount(3 + spells.length)
      expect(await unreadableOnRing(page)).toEqual([])
    })
  }
}

/** Sixteen things in the bag and seven spells known, as far on as the story goes: the bag lies across the picture. */
async function fillBagAndSpells(page: Page): Promise<void> {
  await page.evaluate(() => {
    type Entry = { name: string }
    const root = document.querySelector('#app') as unknown as {
      __vue_app__: {
        config: {
          globalProperties: {
            $pinia: {
              _s: Map<
                string,
                {
                  rawInventory: Entry[]
                  rawSpells: Entry[]
                  bagEntries: string[]
                  spellEntries: string[]
                }
              >
            }
          }
        }
      }
    }
    const game = root.__vue_app__.config.globalProperties.$pinia._s.get('game')!
    const many = (word: string, count: number): Entry[] =>
      Array.from({ length: count }, (_, i) => ({
        ...game.rawInventory[0],
        name: `${word} ${i + 1}`,
      }))
    const things = many('Thing', 16)
    const spells = many('Spell', 7)
    game.rawInventory = things
    game.rawSpells = spells
    game.bagEntries = things.map((entry) => entry.name)
    game.spellEntries = spells.map((entry) => entry.name)
  })
  await expect(page.locator('[data-belt-pic^="item:"]')).toHaveCount(16)
}

// A person standing low in the picture: her fans are centred on buttons close to the bag (rq-vwdz).
for (const size of [
  { width: 1512, height: 862 },
  { width: 1030, height: 597 },
]) {
  test(`no Cast on or Use with choice of a person standing low lies on the open bag, and all are reached, at ${size.width}x${size.height} (rq-vwdz)`, async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize(size)
    await toTheCottageWithBread(page, {
      grandmother: { x: 0.6, y: 0.65, width: 0.1, height: 0.35 },
    })
    await fillBagAndSpells(page)
    await expect(page.locator('.lq-belt-bar')).toBeVisible()
    await page.locator('[data-area-press="grandmother"]').focus()
    await page.keyboard.press('Enter')
    for (const [action, count] of [
      ['Cast on…', 7],
      ['Use with…', 16],
    ] as const) {
      await page
        .locator('.lq-press-ring')
        .getByRole('menuitem', { name: action })
        .click()
      const fan = page.getByRole('menu', { name: action.replace('…', '') })
      await expect(fan.getByRole('menuitem')).toHaveCount(count)
      const lowest = async (): Promise<number> => {
        const box = (await fan.boundingBox())!
        return box.y + box.height
      }
      const bag = (await page.locator('.lq-belt-bar').boundingBox())!
      expect(await lowest()).toBeLessThanOrEqual(bag.y)
      // Up from the first choice is the last: it is scrolled into the fan, above the bag.
      await page.keyboard.press('ArrowUp')
      const last = fan.getByRole('menuitem').last()
      await expect(last).toBeFocused()
      await expect(last).toBeInViewport({ ratio: 1 })
      const pill = (await last.boundingBox())!
      expect(pill.y + pill.height).toBeLessThanOrEqual(bag.y)
      await page.keyboard.press('Escape')
    }
  })
}

// The ring's own buttons, not only its fans, keep off the bag (rq-o0fn): pressed at the boots, and at the waist in a lower window.
for (const [size, spot] of [
  [{ width: 1030, height: 597 }, 'boots'],
  [{ width: 1030, height: 541 }, 'waist'],
] as const) {
  test(`no button of the ring of a person pressed at the ${spot} lies on the open bag, at ${size.width}x${size.height} (rq-o0fn)`, async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize(size)
    await toTheCottageWithBread(page, {
      grandmother: { x: 0.6, y: 0.5, width: 0.1, height: 0.5 },
    })
    await fillBagAndSpells(page)
    const bag = (await page.locator('.lq-belt-bar').boundingBox())!
    const person = (await page
      .locator('[data-area-press="grandmother"]')
      .boundingBox())!
    // The boots are the lowest of her to be seen: just above the bag.
    const y =
      spot === 'boots'
        ? Math.min(person.y + person.height, bag.y) - 4
        : person.y + person.height / 2
    await page.mouse.click(person.x + person.width / 2, y)
    const ring = page.getByRole('menu', { name: 'Grandmother' })
    await expect(ring.getByRole('menuitem', { name: 'Cast on…' })).toBeVisible()
    await expect.poll(() => unreadableOnRing(page)).toEqual([])
    await page.screenshot({ path: `test-results/ring-over-bag-${spot}.png` })
  })
}

test('with the bag put away, a ring pressed low keeps its place, down where the open bag would lie (rq-o0fn)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1030, height: 597 })
  await toTheCottageWithBread(page, {
    grandmother: { x: 0.6, y: 0.5, width: 0.1, height: 0.5 },
  })
  await fillBagAndSpells(page)
  const bag = (await page.locator('.lq-belt-bar').boundingBox())!
  await page.locator('[data-belt-switch="bag"]').click()
  await expect(page.locator('[data-belt-pic="item:Thing 1"]')).toBeHidden()
  const person = (await page
    .locator('[data-area-press="grandmother"]')
    .boundingBox())!
  await page.mouse.click(person.x + person.width / 2, bag.y - 4)
  const ring = page.getByRole('menu', { name: 'Grandmother' })
  const castOn = ring.getByRole('menuitem', { name: 'Cast on…' })
  await expect(castOn).toBeVisible()
  const disc = (await castOn.boundingBox())!
  expect(disc.y + disc.height).toBeGreaterThan(bag.y)
})

test('a ring opened from the bag moves up with the bag when the typing box comes up, and back (rq-l42n)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 580 })
  await toTheCottageWithBread(page)
  await page.locator('[data-belt-pic="item:bread"]').click()
  const ring = page.getByRole('menu', { name: 'Bread' })
  await expect(ring.getByRole('menuitem').first()).toBeVisible()
  const coins = async (): Promise<number[]> =>
    page
      .locator('.lq-ring-coin')
      .evaluateAll((els) =>
        els.map((el) => Math.round(el.getBoundingClientRect().top)),
      )
  const before = await coins()

  await page.keyboard.press('F1')
  await expect(page.locator('.lq-stage-box')).toBeVisible()
  await expect.poll(() => unreadableOnRing(page)).toEqual([])

  // Away again, the ring is where the press put it.
  await page.keyboard.press('F1')
  await expect(page.locator('.lq-stage-box')).toHaveCount(0)
  await expect.poll(coins).toEqual(before)
})

/** The ring's discs and words that lie on the bag or reach outside the window. */
async function unreadableOnRing(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bag = document.querySelector('.lq-belt-bar')!.getBoundingClientRect()
    const banner = document.querySelector('.lq-ring-name')!
    const coins = [...document.querySelectorAll('.lq-ring-coin')].flatMap(
      (coin) => {
        const word = coin.querySelector('.lq-ring-word')!
        const range = document.createRange()
        range.selectNodeContents(word)
        const label = word.textContent!.trim()
        return [
          { name: `${label} disc`, r: coin.getBoundingClientRect() },
          { name: `${label} word`, r: range.getBoundingClientRect() },
        ]
      },
    )
    const parts = [
      ...coins,
      { name: 'name banner', r: banner.getBoundingClientRect() },
    ]
    return parts
      .filter(
        ({ r }) =>
          (r.left < bag.right &&
            r.right > bag.left &&
            r.top < bag.bottom &&
            r.bottom > bag.top) ||
          r.left < 0 ||
          r.top < 0 ||
          r.right > window.innerWidth ||
          r.bottom > window.innerHeight,
      )
      .map(({ name }) => name)
  })
}

test("in a low window the letter's whole caption shows beside its open ring, with the typing box hidden or shown (rq-d6en)", async ({
  page,
}): Promise<void> => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 1280, height: 580 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.locator('.lq-chapter-button').click()
  const steps = ACT1_GOLDEN.commands
  for (const command of steps.slice(0, steps.indexOf('examine letter') + 1))
    await sendToGame(page, command)
  await skipTelling(page)
  await page.locator('[data-belt-pic="item:mother\'s letter"]').click()
  await expect(page.locator('.lq-belt-caption')).toContainText('blurred away')

  /** Which parts of the ring the caption lies over, and how far it runs outside the window. */
  const faults = (): Promise<{ outside: number; over: string[] }> =>
    page.evaluate(() => {
      const cap = document
        .querySelector('.lq-belt-caption')!
        .getBoundingClientRect()
      const over = [
        ...document.querySelectorAll(
          '.lq-ring-coin, .lq-ring-word, .lq-ring-name, .lq-ring-pill, .lq-belt',
        ),
      ]
        .filter((part) => {
          const r = part.getBoundingClientRect()
          return (
            r.left < cap.right &&
            r.right > cap.left &&
            r.top < cap.bottom &&
            r.bottom > cap.top
          )
        })
        .map((part) => part.className)
      const outside = Math.max(
        0,
        -cap.top,
        -cap.left,
        cap.right - innerWidth,
        cap.bottom - innerHeight,
      )
      return { outside, over }
    })
  const box = page.getByLabel('Command', { exact: true })
  for (const shown of [false, true, false]) {
    if ((await box.isVisible()) !== shown) await page.keyboard.press('F1')
    await expect(box).toBeVisible({ visible: shown })
    await expect.poll(faults).toEqual({ outside: 0, over: [] })
    // The fan of spells opens on a side of the ring, where the caption stands.
    await page.getByRole('menuitem', { name: /Cast on/ }).click()
    await expect(page.locator('.lq-ring-pill').first()).toBeVisible()
    await expect.poll(faults).toEqual({ outside: 0, over: [] })
    await page.keyboard.press('Escape')
    await expect(page.locator('.lq-ring-pill')).toHaveCount(0)
  }
})

/**
 * Walk the open fan by arrow keys, past its end and round to its start, and
 * say which choices have a focus frame cut off or faded, and on which sides.
 */
async function cutFrames(page: Page): Promise<string[]> {
  const pills = page.locator('.lq-ring-pill')
  await expect(pills.first()).toBeFocused()
  const count = await pills.count()
  const cut: string[] = []
  for (const key of ['ArrowDown', 'ArrowUp']) {
    for (let step = 0; step < count; step++) {
      // A move that scrolls the fan redraws its arc and fade a frame later.
      await page.evaluate(
        () =>
          new Promise((drawn) =>
            requestAnimationFrame(() => requestAnimationFrame(drawn)),
          ),
      )
      cut.push(
        ...(await page.evaluate(() => {
          const pill = document.activeElement as HTMLElement
          const fan = pill.closest<HTMLElement>('.lq-ring-fan')!
          const style = getComputedStyle(pill)
          const name = pill.textContent!.trim()
          if (style.outlineStyle === 'none') return [`${name}: no frame`]
          const reach =
            parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)
          const r = pill.getBoundingClientRect()
          const f = fan.getBoundingClientRect()
          // What the fan shows: its scrollport, less the fade at its foot.
          const fade = fan.classList.contains('lq-ring-more') ? 40 : 0
          // The ring's layer cuts off too, at the picture's edges.
          const ring = fan.parentElement!.getBoundingClientRect()
          const x = f.left + fan.clientLeft
          const y = f.top + fan.clientTop
          const over = {
            left: Math.max(ring.left, x) - (r.left - reach),
            top: Math.max(ring.top, y) - (r.top - reach),
            right: r.right + reach - Math.min(ring.right, x + fan.clientWidth),
            bottom:
              r.bottom +
              reach -
              Math.min(ring.bottom, y + fan.clientHeight - fade),
          }
          return Object.entries(over)
            .filter(([, by]) => by > 0.5)
            .map(([side]) => `${name}: ${side}`)
        })),
      )
      await page.keyboard.press(key)
    }
  }
  return cut
}

/** Open the fan of `action` on the open ring from the keyboard. */
async function openFanByKey(page: Page, action: RegExp): Promise<void> {
  await page.getByRole('menuitem', { name: action }).focus()
  await page.keyboard.press('Enter')
}

test('the whole focus frame shows round every choice of a fan, on either side of the ring (rq-1i5j)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1024, height: 580 })
  // The hearth lies at the picture's top, so its fan stands against that edge.
  await toTheCottageWithBread(page, {
    hearth: { x: 0.3, y: 0, width: 0.1, height: 0.1 },
  })
  // More spells than the picture has room for, so the fan of spells scrolls.
  await page.evaluate(() => {
    const root = document.querySelector('#app') as unknown as {
      __vue_app__: {
        config: {
          globalProperties: {
            $pinia: { _s: Map<string, { spellEntries: string[] }> }
          }
        }
      }
    }
    root.__vue_app__.config.globalProperties.$pinia._s.get(
      'game',
    )!.spellEntries = Array.from({ length: 12 }, (_, i) => `Spell ${i + 1}`)
  })
  const sides = new Set<string>()
  const check = async (action: RegExp): Promise<void> => {
    await openFanByKey(page, action)
    const fan = page.locator('.lq-ring-fan')
    sides.add((await fan.getAttribute('class'))!.match(/lq-ring-fan-(\w+)/)![1])
    expect(await cutFrames(page)).toEqual([])
    await page.keyboard.press('Escape')
    await expect(fan).toHaveCount(0)
  }

  await page.locator('[data-belt-pic="item:bread"]').click()
  await check(/Cast on/)
  await page.keyboard.press('Escape')

  await page.locator('[data-area-press="grandmother"]').focus()
  await page.keyboard.press('Enter')
  await check(/Use with/)
  await check(/Cast on/)
  await page.keyboard.press('Escape')

  await page.locator('[data-area-press="hearth"]').focus()
  await page.keyboard.press('Enter')
  await check(/Cast on/)
  expect([...sides].sort()).toEqual(['left', 'right'])
})
