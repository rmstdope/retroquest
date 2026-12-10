/**
 * A long name on the smallest sideways phone (rq-gvn6): where the press ring
 * cannot grow round the name on one line, it wraps to two lines inside its
 * parchment banner, the banner grows taller, and nothing of it is cut or
 * under a button. Act I is played with the dev server's `debug act1` and
 * finished, then Act II's road is walked into the Market District, where
 * Master Merchant Aldric stands.
 */
import {
  test,
  expect,
  enterCommand,
  closeTypingBox,
  skipTelling,
  type Page,
} from './fixtures'

/** Press a thing where it is, waiting until it shows (a forced click does not wait). */
async function pressThing(page: Page, id: string): Promise<void> {
  const thing = page.locator(`[data-area-press="${id}"]`)
  await expect(thing).toBeVisible()
  await thing.click({ force: true })
}

/** The app's game store, as much of it as this spec reads. */
interface AppRoot extends Element {
  __vue_app__?: {
    config: {
      globalProperties: {
        $pinia: {
          state: {
            value: {
              game: {
                turns: { command: string | null }[]
                questProgress: { actNumber: number } | null
              }
            }
          }
        }
      }
    }
  }
}

/** The number of the act the game is in, from its own progress record. */
async function actNumber(page: Page): Promise<number | null> {
  return page.evaluate(() => {
    const root: AppRoot | null = document.querySelector('#app')
    return (
      root?.__vue_app__?.config.globalProperties.$pinia.state.value.game
        .questProgress?.actNumber ?? null
    )
  })
}

/** Close every chapter page until act `act` is being played. */
async function readPagesTo(page: Page, act: number): Promise<void> {
  const chapterButton = page.locator('.lq-chapter-button')
  for (;;) {
    if (await chapterButton.isVisible()) await chapterButton.click()
    else if ((await actNumber(page)) === act) return
    else await expect(chapterButton).toBeVisible()
  }
}

/** Send one command, wait until it is the game's newest turn, and skip its telling. */
async function type(page: Page, command: string): Promise<void> {
  await enterCommand(page, command)
  await expect
    .poll(() =>
      page.evaluate(() => {
        const root: AppRoot | null = document.querySelector('#app')
        const turns =
          root?.__vue_app__?.config.globalProperties.$pinia.state.value.game
            .turns
        return turns?.at(-1)?.command ?? null
      }),
    )
    .toBe(command)
  await skipTelling(page)
  const goOn = page.locator(
    '.lq-arrival-card:not(.lq-arrival-fade-leave-active) .lq-arrival-hint:visible',
  )
  for (let turn = 0; turn < 8 && (await goOn.count()) > 0; turn++)
    await page.keyboard.press('Enter')
}

/** Play Act I's script, finish it, and walk Act II's road into the Market District. */
async function toTheMarket(page: Page): Promise<void> {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await readPagesTo(page, 1)
  await type(page, 'debug act1')
  await expect(
    page.locator('main').getByText("Debug script 'act1' played"),
  ).toBeVisible({ timeout: 60_000 })
  await type(page, 'use map')
  await readPagesTo(page, 2)
  for (const command of [
    'examine camp',
    'take pass',
    'n',
    'use pass with gate captain',
    'n',
    'e',
  ])
    await type(page, command)
  await closeTypingBox(page)
  await expect(page.locator('.lq-name-text')).toHaveText('Market District')
}

test.describe('on the smallest sideways phone, a long name', () => {
  test.use({ hasTouch: true, isMobile: true })
  test('shows on two lines inside its banner, nothing cut and clear of every button (rq-gvn6)', async ({
    page,
  }): Promise<void> => {
    test.setTimeout(120_000)
    await page.setViewportSize({ width: 568, height: 320 })
    await toTheMarket(page)
    const goOn = page.locator(
      '.lq-arrival-card:not(.lq-arrival-fade-leave-active) .lq-arrival-hint:visible',
    )
    for (let turn = 0; turn < 8 && (await goOn.count()) > 0; turn++)
      await page.keyboard.press('Enter')
    await expect(page.locator('.lq-arrival-card')).toHaveCount(0)
    await pressThing(page, 'master-merchant-aldric')
    await expect(
      page.getByRole('menu', { name: 'Master Merchant Aldric' }),
    ).toBeVisible()
    const parts = await page.evaluate(() => {
      const box = (el: Element): number[] => {
        const r = el.getBoundingClientRect()
        return [r.left, r.top, r.right, r.bottom]
      }
      const name = document.querySelector<HTMLElement>('.lq-ring-name')!
      const style = getComputedStyle(name)
      return {
        name: box(name),
        lines: Math.round(
          (name.clientHeight -
            parseFloat(style.paddingTop) -
            parseFloat(style.paddingBottom)) /
            parseFloat(style.lineHeight),
        ),
        cut:
          name.scrollWidth > name.clientWidth ||
          name.scrollHeight > name.clientHeight,
        coins: [...document.querySelectorAll('.lq-ring-coin')].map(box),
        stage: box(document.querySelector('.lq-stage')!),
      }
    })
    await page.screenshot({ path: test.info().outputPath('long-name.png') })
    expect(parts.lines).toBe(2)
    expect(parts.cut).toBe(false)
    expect(parts.name[0]).toBeGreaterThanOrEqual(parts.stage[0])
    expect(parts.name[1]).toBeGreaterThanOrEqual(parts.stage[1])
    expect(parts.name[2]).toBeLessThanOrEqual(parts.stage[2])
    expect(parts.name[3]).toBeLessThanOrEqual(parts.stage[3])
    // A button is round: it covers the name where its circle meets the name's box.
    for (const coin of parts.coins) {
      const r = (coin[2] - coin[0]) / 2
      const c = { x: coin[0] + r, y: coin[1] + r }
      const near = {
        x: Math.max(parts.name[0], Math.min(c.x, parts.name[2])),
        y: Math.max(parts.name[1], Math.min(c.y, parts.name[3])),
      }
      expect(Math.hypot(c.x - near.x, c.y - near.y)).toBeGreaterThanOrEqual(r)
    }
  })
})
