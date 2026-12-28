/**
 * The room's title (rq-b9zi): walking back into a room tells "You are in" and
 * its name over the middle of the picture, which then settles as the room's
 * name alone in the corner; any key settles it at once, and a press on a
 * thing in the picture goes through it. The room card lists no one and nothing.
 */
import { test, expect, type Page, enterCommand } from './fixtures'

interface VueHost {
  __vue_app__: {
    config: {
      globalProperties: {
        $pinia: { state: { value: { game: Record<string, unknown> } } }
      }
    }
  }
}

/** Open the real game past its title page, play Act I's script, and leave the command box open. */
async function playedAct(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await page.waitForFunction(() => {
    const app = (document.querySelector('#app') as unknown as VueHost)
      .__vue_app__
    return app && !app.config.globalProperties.$pinia.state.value.game.loading
  })
  await page.evaluate(() => {
    const app = (document.querySelector('#app') as unknown as VueHost)
      .__vue_app__
    const store = app.config.globalProperties.$pinia.state.value.game
    store.showTitle = false
    store.showModal = false
    store.modalChapter = null
    store.modalQuest = null
    store.modalQueue = []
    store.acceptInput = true
  })
  await command(page, 'debug act1')
  await expect(
    page.locator('main').getByText("Debug script 'act1' played"),
  ).toBeVisible()
}

/** Type `text` in the command box and send it. */
async function command(page: Page, text: string): Promise<void> {
  await enterCommand(page, text)
}

/** Walk back west into a room already visited, and bring its picture up. */
async function walkBack(page: Page): Promise<void> {
  await command(page, 'go west')
  await expect(page.locator('.lq-stage-picture.lq-scene-idle')).toHaveCount(1)
}

test('walking back into a room tells its name over the picture, then in the corner', async ({
  page,
}): Promise<void> => {
  await playedAct(page)
  await walkBack(page)
  const title = page.getByTestId('room-title')
  await expect(title).toBeVisible()
  await expect(title).toContainText('You are in')
  const name = (await title.locator('.lq-room-title-name').textContent()) ?? ''
  expect(name.length).toBeGreaterThan(0)
  const corner = page.locator('.lq-stage-plate .lq-room-name')
  await expect(corner.locator('.lq-name-text')).toHaveText(name)
  await expect(corner).toHaveCSS('opacity', '0')
  // It settles by itself: the title goes and the corner's name comes back.
  await expect(title).toHaveCount(0, { timeout: 8000 })
  await expect(corner).toHaveCSS('opacity', '1', { timeout: 4000 })
  await expect(
    page.getByRole('region', { name: 'Current location' }),
  ).not.toContainText('You are in')
})

/** Answer the picture manifest as if the studio had placed the priest on the chapel's picture. */
async function placePriest(page: Page): Promise<void> {
  await page.route('**/images/generated/manifest.json', async (route) => {
    const response = await route.fetch()
    const manifest = (await response.json()) as Record<
      string,
      Record<string, unknown>
    >
    manifest['act1-village-chapel'] = {
      ...manifest['act1-village-chapel'],
      areas: { priest: { x: 0.36, y: 0.62, width: 0.1, height: 0.26 } },
    }
    await route.fulfill({ json: manifest })
  })
}

/**
 * Where the priest's button is centred, read in one go (rq-n0mb, rq-o18m):
 * the picture's buttons are made afresh when its image arrives, which can be
 * just after the title, so a button found in one step may be gone when its
 * box is asked for in the next. A layer remade after the read puts the button
 * in the same place, so the pointer lands on him either way.
 */
async function priestCentre(page: Page): Promise<{ x: number; y: number }> {
  const priest = await page.waitForFunction(
    () => {
      const button = document.querySelector('[data-area-press="priest"]')
      const box = button?.getBoundingClientRect()
      return box && box.width > 0 && box.height > 0
        ? { x: box.x + box.width / 2, y: box.y + box.height / 2 }
        : null
    },
    undefined,
    { timeout: 3000 },
  )
  // Never null once the wait has resolved; the check narrows the type.
  const at = await priest.jsonValue()
  if (!at) throw new Error('the priest is not placed')
  return at
}

test('a press on someone in the picture goes through the title, opens their ring and settles it', async ({
  page,
}): Promise<void> => {
  await placePriest(page)
  await playedAct(page)
  await walkBack(page)
  const title = page.getByTestId('room-title')
  await expect(title).toHaveText(/Village Chapel/)
  // The press lands where the priest is; the picture drifts, so the mouse
  // goes there rather than waiting for the button to stand still. The wait is
  // short, so the press comes while the title is still up. The pointer comes
  // onto him first and presses once his mark is up, as a person's does: a mark
  // brought up by the move and pressed in the same millisecond loses the press.
  const at = await priestCentre(page)
  await page.mouse.move(at.x, at.y)
  await expect(page.locator('[data-area-mark="priest"]')).toBeVisible()
  await page.mouse.click(at.x, at.y)
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(title).toHaveCount(0, { timeout: 2500 })
})

test('any key settles the title at once', async ({ page }): Promise<void> => {
  await playedAct(page)
  await walkBack(page)
  const title = page.getByTestId('room-title')
  await expect(title).toBeVisible()
  await page.keyboard.press('Shift')
  await expect(title).toHaveCount(0, { timeout: 2500 })
})

/**
 * Note every name the corner shows (not faded out), from now until `told`
 * is on the page (the arrival or the title telling the room).
 */
async function watchCorner(page: Page, told: string): Promise<void> {
  await page.evaluate((doneSelector) => {
    const seen: string[] = []
    ;(window as unknown as { cornerSeen: string[] }).cornerSeen = seen
    const look = (): void => {
      const name = document.querySelector('.lq-stage-plate .lq-room-name')
      if (name && name.textContent && getComputedStyle(name).opacity !== '0')
        seen.push(name.textContent)
      if (!document.querySelector(doneSelector)) requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  }, told)
}

/** The names the corner showed since `watchCorner`. */
async function cornerSeen(page: Page): Promise<string[]> {
  return page.evaluate(
    () => (window as unknown as { cornerSeen: string[] }).cornerSeen,
  )
}

const ARRIVAL_UP = '[data-testid="arrival-on-picture"].lq-on'
const TITLE_UP = '[data-testid="room-title"]'

test('starting the game names no room in the corner before the first room is told', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await watchCorner(page, ARRIVAL_UP)
  await page.locator('.lq-chapter-button').click()
  await expect(page.locator(ARRIVAL_UP)).toBeVisible()
  expect(await cornerSeen(page)).toEqual([])
})

test('waking into a new room does not name it in the corner before its arrival tells it', async ({
  page,
}): Promise<void> => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.locator('.lq-chapter-button').click()
  const arrival = page.locator(ARRIVAL_UP)
  await expect(arrival).toBeVisible()
  for (let turn = 0; turn < 8 && (await arrival.isVisible()); turn++)
    await page.keyboard.press('Enter')
  await watchCorner(page, ARRIVAL_UP)
  await command(page, 'say hello to voice')
  // The waking is read in the dark first (about fifteen seconds unnarrated).
  await expect(arrival).toContainText("Elior's Cottage", { timeout: 40_000 })
  expect(await cornerSeen(page)).not.toContain("Elior's Cottage")
})

test('walking back into a room does not name it in the corner before its title tells it', async ({
  page,
}): Promise<void> => {
  await playedAct(page)
  await watchCorner(page, TITLE_UP)
  await command(page, 'go west')
  const title = page.getByTestId('room-title')
  await expect(title).toBeVisible()
  const name = (await title.locator('.lq-room-title-name').textContent()) ?? ''
  expect(name.length).toBeGreaterThan(0)
  expect(await cornerSeen(page)).not.toContain(name)
})

test('moving the mouse shows the names in full while the title is still up', async ({
  page,
}): Promise<void> => {
  await placePriest(page)
  await playedAct(page)
  await walkBack(page)
  const title = page.getByTestId('room-title')
  await expect(title).toBeVisible()
  // Onto the priest, which is bare picture; the wait is short, so the mouse
  // moves while the title is still up.
  const at = await priestCentre(page)
  await page.mouse.move(at.x, at.y)
  await page.mouse.move(at.x + 5, at.y + 5)
  await expect(page.locator('.lq-area-mark').first()).toBeVisible()
  await expect(page.locator('.lq-area-names')).toHaveCSS('opacity', '1', {
    timeout: 1000,
  })
  await expect(title).toBeVisible()
})

test('in a very low window no story card lies over the name of the room walked into', async ({
  page,
}): Promise<void> => {
  await playedAct(page)
  await page.setViewportSize({ width: 1280, height: 510 })
  // Note, after every frame painted with the title up, whether a card's shown part meets its words.
  await page.evaluate(() => {
    const seen = { frames: 0, covered: 0 }
    ;(window as unknown as { titleSeen: typeof seen }).titleSeen = seen
    const look = (): void => {
      const words = [
        ...document.querySelectorAll('[data-testid="room-title"] > span'),
      ].map((span) => span.getBoundingClientRect())
      const story = document
        .querySelector('[data-lq-clip]')
        ?.getBoundingClientRect()
      const cards = [
        ...document.querySelectorAll('[data-lq-obstacle="card"]'),
      ].map((card) => card.getBoundingClientRect())
      if (words.length && story && cards.length) {
        seen.frames++
        const over = words.some((word) =>
          cards.some(
            (card) =>
              word.left < card.right &&
              card.left < word.right &&
              word.top < Math.min(card.bottom, story.bottom) &&
              Math.max(card.top, story.top) < word.bottom,
          ),
        )
        if (over) seen.covered++
      }
      requestAnimationFrame(painted)
    }
    // Read after the frame is painted, when every frame callback has had its say.
    const painted = (): void => {
      setTimeout(look)
    }
    requestAnimationFrame(painted)
  })
  await walkBack(page)
  const title = page.getByTestId('room-title')
  await expect(title).toBeVisible()
  await expect(title).toHaveCount(0, { timeout: 8000 })
  const seen = await page.evaluate(
    () =>
      (window as unknown as { titleSeen: { frames: number; covered: number } })
        .titleSeen,
  )
  expect(seen.frames).toBeGreaterThan(0)
  expect(seen.covered).toBe(0)
})
