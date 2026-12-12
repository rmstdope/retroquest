/**
 * The game saves itself as the player walks: the corner mark says so, the
 * autosave is the first card of Load game, and Continue offers it.
 */
import { test, expect, type Page, enterCommand } from './fixtures'

/** Start a new game and walk from the dream into the next room (the cottage). */
async function walkARoom(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if (!localStorage.getItem('retroquest_settings'))
      localStorage.setItem('retroquest_settings', '{"narrationVolume":0}')
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.locator('.lq-chapter-button').click()
  await enterCommand(page, 'talk to voice')
}

test('walking into a room autosaves; Continue and Load game offer it', async ({
  page,
}) => {
  await walkARoom(page)
  await expect(page.locator('.lq-autosave')).toHaveText('↻ Saved')
  await expect(page.locator('.lq-autosave')).toHaveCount(0)

  await page.reload()
  const cont = page.getByRole('button', { name: /^Continue/ })
  await expect(cont.locator('.lq-continue-line')).toContainText(
    'Autosave · Act I · Today',
  )
  await page.getByRole('button', { name: 'Load game' }).click()
  await expect(
    page.getByRole('button', { name: /^Load the autosave: Act I,/ }),
  ).toBeFocused()
  await page.keyboard.press('Escape')

  await cont.click()
  await expect(page.locator('.lq-title-page')).toHaveCount(0)
  await expect(page.locator('.lq-room-title, .lq-arrival-card')).toContainText(
    "Elior's Cottage",
  )
})
