/**
 * The Escape menu: there is no top bar, ☰ and Escape open the menu, a window
 * opened from it comes back to it, Quit lands on the main menu, and F switches
 * full screen.
 */
import { test, expect, type Page } from './fixtures'

/** Start a new game on a laptop and close the opening chapter page. */
async function start(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.locator('.lq-chapter-button').click()
}

test('has no top bar, and Escape opens the menu with focus on Save', async ({
  page,
}): Promise<void> => {
  await start(page)
  await expect(page.getByRole('banner')).toHaveCount(0)
  await expect(page.getByTestId('quest-progress')).toHaveCount(0)

  await page.keyboard.press('Escape')
  const menu = page.getByRole('dialog', { name: 'Menu' })
  await expect(menu).toBeVisible()
  await expect(menu.getByText('Paused')).toBeVisible()
  await expect(
    menu.getByRole('button', { name: 'Save', exact: true }),
  ).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(
    menu.getByRole('button', { name: 'Load', exact: true }),
  ).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
})

test('Settings comes back to the menu, and has the Full screen switch', async ({
  page,
}): Promise<void> => {
  await start(page)
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Full screen' })).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Settings', exact: true }),
  ).toBeFocused()
})

test('Quit asks first, Cancel goes back, and quitting lands on the main menu', async ({
  page,
}): Promise<void> => {
  await start(page)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Quit', exact: true }).click()
  const question = page.getByRole('dialog', { name: 'Quit to the main menu?' })
  await expect(question.getByRole('button', { name: 'Cancel' })).toBeFocused()

  await question.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()

  await page.getByRole('button', { name: 'Quit', exact: true }).click()
  await question.getByRole('button', { name: 'Quit without saving' }).click()
  await expect(page.locator('.lq-title-page')).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0)
})

test('Escape does nothing on the title page', async ({
  page,
}): Promise<void> => {
  await page.goto('/')
  await expect(page.locator('.lq-title-page')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.lq-title-page')).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0)
})

test('on a tall screen the menu button does not cover the Journal button', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.locator('.lq-chapter-button').click()
  const menu = await page
    .getByRole('button', { name: 'Menu', exact: true })
    .boundingBox()
  const story = await page
    .getByRole('button', { name: /^⟲ Journal/ })
    .boundingBox()
  expect(menu).not.toBeNull()
  expect(story).not.toBeNull()
  expect(story!.x + story!.width).toBeLessThanOrEqual(menu!.x)
})

test('on a tall screen the longest room name keeps its ▾ beside Journal and the menu button', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.locator('.lq-chapter-button').click()
  // Act III's "Submerged Antechamber" is the longest room name in the game.
  await page.evaluate(() => {
    const host = document.querySelector('#app') as unknown as {
      __vue_app__: {
        config: {
          globalProperties: {
            $pinia: { state: { value: { game: { roomName: string } } } }
          }
        }
      }
    }
    host.__vue_app__.config.globalProperties.$pinia.state.value.game.roomName =
      'Submerged Antechamber'
  })
  const name = page.locator('.lq-phone-plate .lq-name-text')
  await expect(name).toHaveText('Submerged Antechamber')
  // A name too long for the row ends in an ellipsis, with the ▾ always kept.
  const caret = page.locator('.lq-phone-plate .lq-name-caret')
  await expect(caret).toBeVisible()
  const nameBox = await caret.boundingBox()
  const story = await page
    .getByRole('button', { name: /^⟲ Journal/ })
    .boundingBox()
  const menu = await page
    .getByRole('button', { name: 'Menu', exact: true })
    .boundingBox()
  expect(nameBox).not.toBeNull()
  expect(story).not.toBeNull()
  expect(menu).not.toBeNull()
  expect(nameBox!.x + nameBox!.width).toBeLessThanOrEqual(story!.x)
  expect(story!.x + story!.width).toBeLessThanOrEqual(menu!.x)
})

/** Whether the menu's list scrolls, and where its Quit and key line sit. */
async function menuFit(page: Page): Promise<{
  scrolls: boolean
  quitBottom: number
  contentBottom: number
  keysTop: number
  journeyHeight: number
}> {
  return page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]') as HTMLElement
    const content = dialog.querySelector('.lq-dialog-content') as HTMLElement
    const quit = dialog.querySelector('.lq-menu-quit') as HTMLElement
    const keys = dialog.querySelector('.lq-dialog-keys') as HTMLElement
    const journey = dialog.querySelector('.lq-menu-journey') as HTMLElement
    return {
      scrolls: content.scrollHeight > content.clientHeight,
      quitBottom: quit.getBoundingClientRect().bottom,
      contentBottom: content.getBoundingClientRect().bottom,
      keysTop: keys.getBoundingClientRect().top,
      journeyHeight: journey.getBoundingClientRect().height,
    }
  })
}

test('the menu fits a short window without scrolling, and keeps its spacing in a tall one', async ({
  page,
}): Promise<void> => {
  await start(page)
  for (const height of [800, 740]) {
    await page.setViewportSize({ width: 1280, height })
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
    const fit = await menuFit(page)
    expect(fit.scrolls, `no scrolling at ${height}`).toBe(false)
    expect(fit.quitBottom).toBeLessThanOrEqual(fit.contentBottom)
    expect(fit.keysTop).toBeGreaterThanOrEqual(fit.contentBottom)
    expect(fit.journeyHeight).toBe(72)
    await page.keyboard.press('Escape')
  }
  await page.setViewportSize({ width: 1280, height: 1000 })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
  expect((await menuFit(page)).journeyHeight).toBe(92)
})

test('a very small window scrolls the list and keeps the key line at the foot', async ({
  page,
}): Promise<void> => {
  await start(page)
  await page.setViewportSize({ width: 1280, height: 480 })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
  const fit = await menuFit(page)
  expect(fit.scrolls).toBe(true)
  expect(fit.keysTop).toBeGreaterThanOrEqual(fit.contentBottom)
})

/** The desktop game's shell, as the page sees it, stubbed in before the page loads. */
async function stubDesktopShell(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.desktopShell = {
      system: 'mac',
      isFullscreen: () => false,
      toggleFullscreen: () => undefined,
      onFullscreen: () => () => undefined,
      setAskBeforeClose: () => undefined,
      onCloseRequest: () => () => undefined,
      quit: () => undefined,
      onSteamOverlay: () => () => undefined,
      // The save files, kept in the page's own storage for the test. Every
      // shell must carry them: the page reads them as it starts.
      saves: localStorage,
      noteSpells: () => undefined,
      noteMoments: () => undefined,
    }
  })
}

/** Seed a quick save from an older version, so the menu shows its note. */
async function seedOldQuickSave(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const old = JSON.stringify({ version: 2, actIndex: 2, state: {} })
    localStorage.setItem('retroquest_settings', '{"narrationVolume":0}')
    localStorage.setItem('retroquest_save', old)
    localStorage.setItem(
      'retroquest_save_meta',
      JSON.stringify({ act: 'Act 3', timestamp: '2026-10-20T21:14:00.000Z' }),
    )
  })
}

for (const note of [false, true]) {
  test(`in the desktop game, Quit game is visible without scrolling in every window up to a tall one${note ? ', with the old quick save note' : ''}`, async ({
    page,
  }): Promise<void> => {
    await stubDesktopShell(page)
    if (note) await seedOldQuickSave(page)
    await page.setViewportSize({ width: 1280, height: 772 })
    await page.goto('/')
    await page
      .getByRole('button', { name: note ? 'New game' : 'Start', exact: true })
      .click()
    await page.locator('.lq-chapter-button').click()
    for (const height of [772, 800, 861, 880, 900, 940]) {
      await page.setViewportSize({ width: 1280, height })
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
      await expect(
        page.getByText('The quick save is from an older version'),
      ).toHaveCount(note ? 1 : 0)
      const fit = await menuFit(page)
      expect(fit.scrolls, `no scrolling at ${height}`).toBe(false)
      expect(fit.keysTop).toBeGreaterThanOrEqual(fit.contentBottom)
      await page.keyboard.press('Escape')
    }
  })
}
