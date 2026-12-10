/**
 * Tab walks nowhere (rq-6xdd): outside the typing box, Tab and Shift-Tab leave
 * focus where it is, on the title page, in the game and in the Escape menu,
 * while the arrows still move the menu's ring.
 */
import { test, expect, type Page } from './fixtures'

/** What has focus, as a short description that tells elements apart. */
function focused(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement
    if (!el) return 'none'
    return `${el.tagName}|${el.className}|${el.textContent?.trim().slice(0, 40)}`
  })
}

/** Press Tab and Shift-Tab a few times; focus must not move. */
async function tabsMoveNothing(page: Page): Promise<void> {
  const before = await focused(page)
  for (const key of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
    await page.keyboard.press(key)
    expect(await focused(page)).toBe(before)
  }
}

test('Tab and Shift-Tab move nothing on the title page, in the game and in the menu', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  const start = page.getByRole('button', { name: 'Start', exact: true })
  await expect(start).toBeVisible()
  await start.focus()
  await tabsMoveNothing(page)

  await start.click()
  await page.locator('.lq-chapter-button').click()
  await tabsMoveNothing(page)

  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
  await tabsMoveNothing(page)
  const first = await focused(page)
  await page.keyboard.press('ArrowDown')
  expect(await focused(page)).not.toBe(first)
})
