/**
 * The room's picture fits a window of any shape (rq-p8md): cropped to fill a
 * stage between 1.5:1 and 2:1, shown whole with blurred strips beyond, the
 * marks of its things on the picture either way.
 */
import {
  test,
  expect,
  beginActOnceRecorded,
  showNames,
  toTheCottage,
  type Page,
} from './fixtures'

/** A thing placed in the picture's lower left corner, where a crop would take it. */
const AREAS = { bread: { x: 0, y: 0.9, width: 0.06, height: 0.1 } }

/** The boxes of the stage and of the frame the picture is drawn in. */
async function boxes(page: Page): Promise<{
  stage: { x: number; y: number; width: number; height: number }
  frame: { x: number; y: number; width: number; height: number }
}> {
  const stage = await page.locator('.lq-stage').boundingBox()
  const frame = await page.locator('.lq-drift .lq-frame').boundingBox()
  if (!stage || !frame) throw new Error('no picture on the stage')
  return { stage, frame }
}

test('a 16:9 window is filled by the picture, with no strips', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await toTheCottage(page, { areas: AREAS })
  const { stage, frame } = await boxes(page)
  expect(frame).toEqual(stage)
  await expect(page.locator('.lq-fill')).toHaveCount(0)
})

for (const { shape, width, height } of [
  { shape: '4:3', width: 1024, height: 768 },
  { shape: '21:9', width: 1720, height: 720 },
  { shape: 'very wide, low', width: 1500, height: 420 },
]) {
  test(`a ${shape} window shows the picture whole, with strips beside it`, async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize({ width, height })
    await toTheCottage(page, { areas: AREAS })
    const { stage, frame } = await boxes(page)
    // Whole: the picture's own shape, inside the stage.
    expect(frame.width / frame.height).toBeCloseTo(16 / 9, 1)
    expect(frame.width).toBeLessThanOrEqual(stage.width + 0.5)
    expect(frame.height).toBeLessThanOrEqual(stage.height + 0.5)
    await expect(page.locator('.lq-fill img.lq-fill-pic')).toHaveCount(1)
    // Darkened only a step, so a dark picture's strips are not black bars.
    await expect(page.locator('.lq-fill')).toHaveCSS(
      'filter',
      'blur(32px) brightness(0.75)',
    )
    await showNames(page)
    const mark = await page.locator('[data-area-mark]').boundingBox()
    expect(mark!.x).toBeGreaterThanOrEqual(frame.x - 1)
    expect(mark!.y + mark!.height).toBeLessThanOrEqual(
      frame.y + frame.height + 1,
    )
  })
}

test('a low window that keeps the picture still has room to tell an arrival', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1500, height: 420 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await beginActOnceRecorded(page)
  const words = page.locator('.lq-arrival-card .lq-arrival-text').last()
  await expect(words).toBeVisible()
  // Several lines at once, not one line under the hint.
  await expect
    .poll(async () => (await words.boundingBox())?.height ?? 0)
    .toBeGreaterThan(130)
})

test('a low window too narrow to keep the picture is the text page', async ({
  page,
}): Promise<void> => {
  await page.setViewportSize({ width: 1000, height: 420 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await beginActOnceRecorded(page)
  await expect(page.locator('.lq-nav-top')).toBeVisible()
  await expect(page.locator('.lq-stage')).toHaveCount(0)
})
