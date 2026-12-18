/**
 * The foot of the picture (rq-2ojk): the words cannot be hidden by hand (no
 * "▾ Hide", no "▴ Show", no N), and both sides reach down to just above the
 * bag's pictures.
 */
import {
  test,
  expect,
  type Locator,
  type Page,
  skipTelling,
  enterCommand as enter,
} from './fixtures'

/** Open the game and close the opening chapter page. */
async function start(page: Page): Promise<void> {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.locator('.lq-chapter-button').click()
}

/** The most room left between a column's foot and the bag's pictures, in px. */
const JUST_ABOVE = 24

/** `column` ends above the bag, and no further up than `JUST_ABOVE`. */
async function expectJustAboveBag(page: Page, column: Locator): Promise<void> {
  const bag = (await page.locator('.lq-belt').boundingBox())!
  const box = (await column.boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(bag.y)
  expect(bag.y - (box.y + box.height)).toBeLessThanOrEqual(JUST_ABOVE)
}

for (const size of [
  { width: 1440, height: 800 },
  { width: 1060, height: 800 },
]) {
  test(`at ${size.width}px nothing hides the words, and they end just above the bag`, async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize(size)
    await start(page)
    await enter(page, 'talk to voice')
    await skipTelling(page)
    await enter(page, 'look')
    await enter(page, 'talk to grandmother')

    const column = page.locator('.lq-story-wrap.lq-cards')
    const speech = page.getByTestId('speech-line').first()
    await expect(speech).toBeVisible()
    await expect(
      page.getByRole('button', { name: /^[▾▴] (Hide|Show)$/ }),
    ).toHaveCount(0)
    await expectJustAboveBag(page, column)
    if (size.width >= 1100)
      await expectJustAboveBag(page, page.getByTestId('speech-zone'))

    await page.evaluate(() => (document.activeElement as HTMLElement)?.blur())
    await page.keyboard.press('n')
    await expect(column).toBeVisible()
    await expect(speech).toBeVisible()
  })
}
