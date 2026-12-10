import {
  test,
  expect,
  sendToGame,
  skipTelling,
  type Locator,
  type Page,
} from './fixtures'

/**
 * A new game's tutorial: the notes in the Dream and the cottage, each leaving
 * open only what it points at, on a laptop (Quests inside the menu) and on a
 * tall screen (the Quests tab).
 */
test.use({ tutorial: true })

/** Start a new game and read the Dream's arrival, so the first note is up. */
async function startGame(page: Page): Promise<void> {
  await page.addInitScript(() =>
    localStorage.setItem('retroquest_settings', '{"narrationVolume":0}'),
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.locator('.lq-chapter-button')).toBeFocused({
    timeout: 6000,
  })
  await page.locator('.lq-chapter-button').click()
  await skipTelling(page)
}

const note = (page: Page): Locator => page.locator('.lq-tutorial-note')

/**
 * Press a name on the picture where a player's mouse would: at its spot, once
 * it has stopped gliding. A locator click cannot, since a name over its own
 * thing leaves for the pointer as soon as the mouse is on it (rq-4dif); the
 * press goes to the thing beneath.
 */
async function pressName(page: Page, name: Locator): Promise<void> {
  // The names glide to their places as the screen settles, and a ring opened
  // where a name only passes can lie under the note: press once it rests.
  await expect(async () => {
    const before = await name.boundingBox()
    expect(before).not.toBeNull()
    await page.waitForTimeout(500)
    expect(await name.boundingBox()).toEqual(before)
  }).toPass({ timeout: 10_000 })
  const box = await name.boundingBox()
  expect(box).not.toBeNull()
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2)
}

/** Read on what is told until the note headed `heading` is up. */
async function waitForNote(page: Page, heading: string): Promise<void> {
  await expect(async () => {
    await skipTelling(page)
    await expect(note(page)).toContainText(heading, { timeout: 1000 })
  }).toPass({ timeout: 30_000 })
}

/** Press the thing of the picture with area `id`, then `action` in its ring. */
async function pressThing(
  page: Page,
  id: string,
  action: string,
): Promise<void> {
  const name = page.locator(`.lq-area-name[data-area-name="${id}"]`)
  await pressName(page, name)
  await page.locator(`[data-ring-action="${action}"]`).click()
}

for (const screen of [
  { name: 'laptop', width: 1440, height: 800 },
  { name: 'tall', width: 800, height: 1100 },
]) {
  test(`the first notes teach the Dream and the waking (${screen.name})`, async ({
    page,
  }, info): Promise<void> => {
    test.setTimeout(120_000)
    await page.setViewportSize(screen)
    await startGame(page)
    const shot = async (name: string): Promise<void> => {
      await page.screenshot({ path: info.outputPath(`${name}.png`) })
    }

    await expect(note(page)).toContainText('Tutorial · looking')
    await expect(page.locator('.lq-tutorial-ring')).toHaveCount(1)
    await shot('1-looking')
    // Talk is shown but shut, so the Dream cannot end early.
    await pressName(
      page,
      page.locator('.lq-area-name[data-area-name="dream-voice"]'),
    )
    await expect(page.locator('[data-ring-action="talk"]')).toHaveAttribute(
      'inert',
      '',
    )
    await expect(
      page.locator('[data-ring-action="examine"]'),
    ).not.toHaveAttribute('inert')
    await page.keyboard.press('Escape')
    await pressThing(page, 'scenery-the-dream-man', 'examine')

    await expect(note(page)).toContainText('Tutorial · the place name')
    await shot('2-place')
    await page.locator('.lq-name-btn').click()
    await page.getByRole('button', { name: '💡 Hint' }).click()

    await expect(note(page)).toContainText('Tutorial · talking')
    await shot('3-talking')
    await pressThing(page, 'dream-voice', 'talk')

    await waitForNote(page, 'Tutorial · quests')
    // The cottage's own picture is up under the note.
    await expect(page.locator('[data-area-press="bread"]')).toHaveCount(1)
    await shot('4-quests')
    if (screen.name === 'laptop') {
      await page.locator('[data-button="menu"]').click()
      await expect(page.locator('.lq-tutorial-left')).toHaveCount(1)
      await shot('4-quests-menu')
      await page.locator('[data-entry="quests"]').click()
      await expect(note(page)).toHaveCount(0)
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
    } else {
      await page.locator('[data-section="quests"]').click()
      await expect(note(page)).toHaveCount(0)
      await page.locator('[data-section="story"]').click()
    }

    await expect(note(page)).toContainText('Tutorial · taking')
    await shot('5-taking')
    await pressThing(page, 'bread', 'take')

    await waitForNote(page, 'Tutorial · using items')
    await expect(page.locator('.lq-tutorial-ring')).toHaveCount(1)
    await shot('6-items')
    await page.locator('[data-belt-pic="item:bread"]').click()
    await expect(page.locator('[data-ring-action="usewith"]')).toHaveAttribute(
      'inert',
      '',
    )
    for (const action of ['use', 'examine'])
      await expect(
        page.locator(`[data-ring-action="${action}"]`),
      ).not.toHaveAttribute('inert')
    await shot('6-items-ring')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Got it' }).click()
    await expect(note(page)).toHaveCount(0)
    await expect(page.locator('[data-tutorial-dim]')).toHaveCount(0)

    // The lantern, the journal and Grandmother: the game is open.
    // Typing waits for the tutorial's end, so the commands go straight in.
    for (const command of [
      'use lantern',
      'talk to grandmother',
      "use Elior's Journal",
      'talk to grandmother',
    ]) {
      await skipTelling(page)
      await sendToGame(page, command)
    }

    await waitForNote(page, 'Tutorial · casting spells')
    // The strap has turned to the Spells by itself.
    const stud = (list: string) => page.locator(`[data-belt-switch="${list}"]`)
    await expect(stud('spells')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.lq-tutorial-ring')).toHaveCount(1)
    await shot('7-casting')
    await page.locator('[data-belt-pic^="spell:"]').click()
    await expect(page.locator('[data-ring-action="caston"]')).toHaveAttribute(
      'inert',
      '',
    )
    await expect(page.locator('[data-ring-action="cast"]')).not.toHaveAttribute(
      'inert',
    )
    await shot('7-casting-ring')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Got it' }).click()

    await waitForNote(page, 'Tutorial · Bag and Spells')
    await expect(page.locator('.lq-tutorial-ring')).toHaveCount(2)
    await shot('7-switching')
    await stud('bag').click()
    await expect(stud('bag')).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Got it' }).click()

    await waitForNote(page, 'Tutorial · folding away')
    await expect(page.locator('.lq-tutorial-ring')).toHaveCount(1)
    await shot('7-folding')
    // Presses during the strap's movement are ignored, so wait it out.
    await expect(page.locator('[data-belt-pic^="item:"]').first()).toBeVisible()
    await expect(async () => {
      if ((await stud('bag').getAttribute('aria-pressed')) === 'true')
        await stud('bag').click()
      await expect(page.locator('[data-belt-pic]')).toHaveCount(0)
    }).toPass()
    await expect(page.locator('.lq-tutorial-ring')).toHaveCount(1)
    await shot('7-folded')
    await page.getByRole('button', { name: 'Got it' }).click()

    await waitForNote(page, 'Tutorial · moving')
    await expect(page.locator('.lq-tutorial-ring')).toHaveCount(3)
    await shot('8-moving')
    if (screen.name === 'laptop') {
      await page.keyboard.press('m')
      await expect(page.locator('.lq-tutorial-left')).toHaveCount(1)
      await shot('8-moving-map')
      await page.keyboard.press('Escape')
    }
    await pressName(
      page,
      page.locator('.lq-area-name[data-area-name="exit-south"]'),
    )

    await waitForNote(page, 'Tutorial · saving and settings')
    await shot('9-saving')
    await page.locator('[data-button="menu"]').first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await shot('9-saving-menu')
    await page.getByRole('button', { name: 'Got it' }).click()
    await expect(note(page)).toHaveCount(0)
    await expect(page.locator('[data-tutorial-dim]')).toHaveCount(0)
  })
}

test('turning the tutorial off is remembered, and the switch brings it back for the next new game', async ({
  page,
}, info): Promise<void> => {
  await page.setViewportSize({ width: 1440, height: 800 })
  await startGame(page)
  const toast = page.locator('.lq-toast')
  const tutorialSwitch = page.getByRole('switch', { name: 'Tutorial' })
  const row = page.locator('[data-stop="tutorial"]')
  const openSettings = async (): Promise<void> => {
    await page.locator('[data-button="menu"]').first().click()
    await page.locator('.lq-menu-entry', { hasText: 'Settings' }).click()
  }

  await page.getByRole('button', { name: 'Turn off tutorial' }).click()
  await expect(note(page)).toHaveCount(0)
  await expect(toast).toHaveText(
    'Tutorial turned off. You can turn it back on in Settings.',
  )
  await page.screenshot({ path: info.outputPath('turned-off.png') })
  await expect(page.locator('[data-tutorial-dim]')).toHaveCount(0)
  await page.keyboard.press('F1')
  await expect(page.locator('.lq-type-input')).toBeVisible()
  await page.keyboard.press('F1')

  // A new visit keeps the choice, and a new game has no notes.
  await startGame(page)
  await expect(note(page)).toHaveCount(0)
  await openSettings()
  await expect(tutorialSwitch).toHaveAttribute('aria-checked', 'false')
  await expect(row).toContainText('From your next new game')
  await tutorialSwitch.click()
  await expect(row).toContainText('From your next new game')
  await page.screenshot({ path: info.outputPath('switched-on.png') })
  await expect(note(page)).toHaveCount(0)

  await startGame(page)
  await expect(note(page)).toContainText('Tutorial · looking')
})

for (const screen of [
  { name: 'laptop', width: 1280, height: 713 },
  { name: 'tall', width: 800, height: 1100 },
  { name: 'phone', width: 390, height: 844 },
]) {
  test(`the talking note rings the voice's name and dot (${screen.name})`, async ({
    page,
  }, info): Promise<void> => {
    await page.setViewportSize(screen)
    await startGame(page)
    await pressThing(page, 'scenery-the-dream-man', 'examine')
    await expect(note(page)).toContainText('Tutorial · the place name')
    await page.locator('.lq-name-btn').click()
    await page.getByRole('button', { name: '💡 Hint' }).click()
    await expect(note(page)).toContainText('Tutorial · talking')

    // The picture drifts and its names glide, so all is read together, again until it holds.
    await expect(async () => {
      const found = await page.evaluate(() => {
        const rect = (selector: string): DOMRect[] =>
          [...document.querySelectorAll(selector)].map((element) =>
            element.getBoundingClientRect(),
          )
        return {
          rings: rect('.lq-tutorial-ring'),
          parts: [
            ...rect('[data-area-mark="dream-voice"]'),
            ...rect('[data-area-name="dream-voice"]'),
          ].map((r) => r.toJSON() as DOMRect),
          ring: rect('.lq-tutorial-ring')[0]?.toJSON() as DOMRect,
          width: window.innerWidth,
          height: window.innerHeight,
        }
      })
      const { ring, parts } = found
      expect(found.rings).toHaveLength(1)
      expect(parts).toHaveLength(2)
      // The whole ring is on the screen, ...
      expect(ring.left).toBeGreaterThanOrEqual(0)
      expect(ring.top).toBeGreaterThanOrEqual(0)
      expect(ring.right).toBeLessThanOrEqual(found.width)
      expect(ring.bottom).toBeLessThanOrEqual(found.height)
      // ... round the dot and the name, and no more than them.
      for (const side of ['left', 'top'] as const) {
        const edge = Math.min(...parts.map((part) => part[side]))
        expect(Math.abs(edge - ring[side] - 4)).toBeLessThanOrEqual(2)
      }
      for (const side of ['right', 'bottom'] as const) {
        const edge = Math.max(...parts.map((part) => part[side]))
        expect(Math.abs(ring[side] - edge - 4)).toBeLessThanOrEqual(2)
      }
    }).toPass({ timeout: 10_000 })
    await page.screenshot({ path: info.outputPath('talking.png') })
  })
}

for (const screen of [
  { name: 'laptop', width: 1440, height: 800 },
  { name: 'tall', width: 800, height: 1100 },
]) {
  test(`a press away from the voice's name and dot opens nothing of its (${screen.name})`, async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize(screen)
    await startGame(page)
    await expect(note(page)).toContainText('Tutorial · looking')
    const ring = page.locator('[data-ring-action]')
    const voice = page.locator('.lq-area-name[data-area-name="dream-voice"]')
    await expect(voice).toBeVisible()

    // The dimmed Menu button (a tab on the tall screen has none) and bare picture.
    const menu = page.locator('[data-button="menu"]')
    if (screen.name === 'laptop') {
      const box = await menu.boundingBox()
      expect(box).not.toBeNull()
      await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2)
      await expect(ring).toHaveCount(0)
    }
    await page.mouse.click(screen.width * 0.15, screen.height * 0.4)
    await expect(ring).toHaveCount(0)

    // The voice's name and its dot still open them.
    await pressName(page, voice)
    await expect(page.locator('[data-ring-action="talk"]')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(ring).toHaveCount(0)
    await page.locator('[data-area-mark="dream-voice"]').click()
    await expect(page.locator('[data-ring-action="talk"]')).toHaveCount(1)
  })
}

for (const screen of [
  { name: 'laptop', width: 1440, height: 800 },
  { name: 'tall', width: 800, height: 1100 },
]) {
  test(`the voice chosen with the keyboard opens its ring at its dot (${screen.name})`, async ({
    page,
  }, info): Promise<void> => {
    await page.setViewportSize(screen)
    await startGame(page)
    await expect(note(page)).toContainText('Tutorial · looking')
    const dot = page.locator('[data-area-mark="dream-voice"]')
    await expect(dot).toBeVisible()
    // The dot glides to its place as the screen settles; the ring hides it.
    let at = (await dot.boundingBox())!
    await expect(async () => {
      const before = at
      await page.waitForTimeout(500)
      at = (await dot.boundingBox())!
      expect(at).toEqual(before)
    }).toPass({ timeout: 10_000 })
    await page.locator('[data-area-press="dream-voice"]').focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('[data-ring-action="talk"]')).toHaveCount(1)
    // The ring names itself round the dot, not round the picture's middle.
    await expect(async () => {
      const name = (await page.locator('.lq-ring-name').boundingBox())!
      expect(
        Math.hypot(
          name.x + name.width / 2 - (at.x + at.width / 2),
          name.y + name.height / 2 - (at.y + at.height / 2),
        ),
      ).toBeLessThan(120)
    }).toPass({ timeout: 5000 })
    await page.screenshot({ path: info.outputPath('voice-ring.png') })
  })
}
