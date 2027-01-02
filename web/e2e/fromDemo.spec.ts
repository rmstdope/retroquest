/**
 * The desktop full game finds the demo's saves: Continue and Load game offer
 * them, and one goes on from where the demo saved it. The demo is stood in by
 * a save this game made, moved to where the idle shell reads the demo's.
 */
import { test, expect, enterCommand } from './fixtures'
import { installIdleShell } from '../src/testing/idleShell'

test("offers the demo's save under Continue and under Load game", async ({
  page,
}) => {
  await page.addInitScript(installIdleShell, 'mac')
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.locator('.lq-chapter-button').click()
  await enterCommand(page, 'save')
  await expect(page.getByText('Game saved').first()).toBeVisible()
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage))
      if (key.startsWith('retroquest_save')) {
        localStorage.setItem(`demo:${key}`, localStorage.getItem(key) ?? '')
        localStorage.removeItem(key)
      }
  })
  await page.reload()

  const cont = page.getByRole('button', { name: /^Continue/ })
  await expect(cont.locator('.lq-continue-line')).toContainText(
    'From the demo · Act I · ',
  )

  await page.getByRole('button', { name: 'Load game' }).click()
  const dialog = page.getByRole('dialog', { name: 'Load game' })
  await expect(
    dialog.getByRole('heading', { name: 'From the demo' }),
  ).toBeVisible()
  const card = dialog.getByRole('button', {
    name: /^Load the quick save from the demo/,
  })
  await expect(card).toBeFocused()
  await expect(card).toBeInViewport()
  await card.click()

  await expect(page.locator('.lq-title-page')).toHaveCount(0)
  await expect(page.locator('.lq-chapter-button')).toHaveCount(0)
})

for (const [width, height] of [
  [1280, 800],
  [1024, 640],
]) {
  test(`opens Load game with the newest save whole in view at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await page.addInitScript(installIdleShell, 'mac')
    await page.goto('/')
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    await page.locator('.lq-chapter-button').click()
    await enterCommand(page, 'save')
    await expect(page.getByText('Game saved').first()).toBeVisible()
    // The quick save filed as the other three kinds too, all moved to the demo.
    await page.evaluate(() => {
      const read = (key: string): string => localStorage.getItem(key) ?? ''
      const entry = {
        ...(JSON.parse(read('retroquest_save_meta')) as object),
        data: read('retroquest_save'),
      }
      const demo = {
        retroquest_save: read('retroquest_save'),
        retroquest_save_meta: read('retroquest_save_meta'),
        retroquest_autosave: JSON.stringify(entry),
        retroquest_save_slots: JSON.stringify([
          { ...entry, slot: 1 },
          ...Array<null>(7).fill(null),
        ]),
        retroquest_named_saves: JSON.stringify([
          // Made last, so the newest, and at the foot of the list.
          {
            ...entry,
            name: 'before-the-well',
            timestamp: new Date(Date.now() + 60_000).toISOString(),
          },
        ]),
      }
      localStorage.clear()
      localStorage.setItem(
        'retroquest_settings',
        JSON.stringify({ narrationVolume: 0 }),
      )
      for (const [key, value] of Object.entries(demo))
        localStorage.setItem(`demo:${key}`, value)
    })
    await page.reload()
    await page.getByRole('button', { name: 'Load game' }).click()

    const dialog = page.getByRole('dialog', { name: 'Load game' })
    await expect(
      dialog.getByRole('button', { name: /from the demo/ }),
    ).toHaveCount(4)
    const newest = dialog.getByRole('button', {
      name: /^Load before-the-well from the demo/,
    })
    await expect(newest).toBeFocused()
    await expect(newest).toBeInViewport({ ratio: 1 })
  })
}
