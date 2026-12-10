/**
 * The bigger map (rq-7ql3): on a laptop M, or Map in the Escape menu, opens
 * it; its window shows the visited places, and pressing one walks Elior
 * there, step by step, leaving an arrival per step. Every layout opens it,
 * a tall window from its menu as well.
 */
import {
  test,
  expect,
  type Page,
  enterCommand as enter,
  gameKey as key,
} from './fixtures'

/** Open the game and close the opening chapter page. */
async function start(page: Page): Promise<void> {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.locator('.lq-chapter-button').click()
}

/** Play the opening of Act I up to the cottage door, where the map has a way out south. */
async function wake(page: Page): Promise<void> {
  const opening = [
    'talk to voice',
    'use lantern',
    'take bread',
    'take lantern',
    'talk to grandmother',
    'use journal',
    'talk to grandmother',
    'search',
    'examine faded photograph',
    'take faded photograph',
    'use faded photograph with grandmother',
  ]
  for (const command of opening) {
    await enter(page, command)
    await page.keyboard.press('Escape')
  }
}

/** The name the plate gives the place the player is in. */
async function placeName(page: Page): Promise<string> {
  const plate = page.getByRole('region', { name: 'Current location' })
  return (await plate.locator('.lq-name-text').innerText()).trim()
}

test('a laptop walks to a visited place from the bigger map, opened with M', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1440, height: 800 })
  await start(page)
  await wake(page)
  const home = await placeName(page)

  await enter(page, 'go south')
  await page.keyboard.press('Escape')
  await expect.poll(() => placeName(page)).not.toBe(home)

  await key(page, 'm')
  const dialog = page.getByRole('dialog', { name: 'Map' })
  await expect(dialog).toContainText('You are here')
  await dialog.getByRole('button', { name: `Go to ${home}` }).click()
  await expect(dialog).toHaveCount(0)
  await expect.poll(() => placeName(page)).toBe(home)
})

test('on the bigger map the arrows ring the visited place that way, and Enter walks there (rq-itkh)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1440, height: 800 })
  await start(page)
  await wake(page)
  const home = await placeName(page)
  await enter(page, 'go south')
  await page.keyboard.press('Escape')
  await expect.poll(() => placeName(page)).not.toBe(home)
  const here = await placeName(page)

  await key(page, 'm')
  const dialog = page.getByRole('dialog', { name: 'Map' })
  await expect(dialog.locator('[data-current="true"]')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  const homeBox = dialog.getByRole('button', { name: `Go to ${home}` })
  await expect(homeBox).toBeFocused()
  expect(await placeName(page)).toBe(here)

  await page.keyboard.press('Enter')
  await expect(dialog).toHaveCount(0)
  await expect.poll(() => placeName(page)).toBe(home)
})

test('the bigger map opened from the menu walks straight into the game, and Escape on it goes back to the menu', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1440, height: 800 })
  await start(page)
  await wake(page)
  const home = await placeName(page)
  await enter(page, 'go south')
  await page.keyboard.press('Escape')
  await expect.poll(() => placeName(page)).not.toBe(home)

  const menu = page.getByRole('dialog', { name: 'Menu' })
  const map = page.getByRole('dialog', { name: 'Map' })
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await menu.getByRole('button', { name: 'Map', exact: true }).click()
  await expect(map).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(menu).toBeVisible()
  await expect(
    menu.getByRole('button', { name: 'Map', exact: true }),
  ).toBeFocused()

  await page.keyboard.press('m')
  await map.getByRole('button', { name: `Go to ${home}` }).click()
  await expect(map).toHaveCount(0)
  await expect(menu).toHaveCount(0)
  await expect.poll(() => placeName(page)).toBe(home)
})

test('M closes the bigger map it opened, back to the game', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1440, height: 800 })
  await start(page)
  await key(page, 'm')
  await expect(page.getByRole('dialog', { name: 'Map' })).toBeVisible()
  await page.keyboard.press('m')
  await expect(page.getByRole('dialog', { name: 'Map' })).toHaveCount(0)
  await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0)
})

test('a tall narrow window opens the bigger map from the menu too, and its Map tab keeps the small one', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 390, height: 800 })
  await start(page)
  await page.getByRole('button', { name: 'Map', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Map' })).toBeVisible()

  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  const menu = page.getByRole('dialog', { name: 'Menu' })
  await menu.getByRole('button', { name: 'Map', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Map' })).toContainText(
    'You are here',
  )
})

test('every place of Act I fits across the bigger map (rq-7319)', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1512, height: 860 })
  await start(page)
  await enter(page, 'debug act1')
  await expect(
    page.locator('main').getByText("Debug script 'act1' played"),
  ).toBeVisible()
  await key(page, 'm')
  const dialog = page.getByRole('dialog', { name: 'Map' })
  await expect(dialog.locator('[data-place="Road to Greendale"]')).toHaveCount(
    1,
  )

  // The body may scroll down, as every window's does, but never sideways:
  // a sideways scroll hides on a laptop and cuts off the places at the edge.
  const overflow = (selector: string): Promise<number> =>
    dialog
      .locator(selector)
      .evaluate((element) => element.scrollWidth - element.clientWidth)
  expect(await overflow('.lq-bigmap-scroll')).toBe(0)
  expect(await overflow('.lq-dialog-content')).toBe(0)
})
