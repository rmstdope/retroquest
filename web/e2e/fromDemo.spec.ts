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
