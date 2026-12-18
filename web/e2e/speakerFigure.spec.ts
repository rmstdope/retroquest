import { test, expect, keepWords, enterCommand as enter } from './fixtures'
/**
 * RDG-1: whoever talks stands at the lower right of the picture, as their
 * whole upright painting, and the words keep beside them (rq-nrj7).
 */

for (const [what, width, height] of [
  ['a wide window', 1440, 900],
  ['a window too narrow for two sides', 1000, 720],
] as const) {
  test(`RDG-1: in ${what} the speaker stands at the right, and no words lie under them`, async ({
    page,
  }): Promise<void> => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await keepWords(page)
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    await page.locator('.lq-chapter-button').click()
    await enter(page, 'talk to voice')
    await enter(page, 'talk to grandmother')

    // The one before fades out over the new one, so it is passed over.
    const figure = page.locator(
      '[data-testid="stage-figure"]:not(.lq-figure-leave-active)',
    )
    await expect(figure).toHaveClass(/lq-figure-loaded/)
    await expect(figure.locator('b')).toHaveText('Grandmother')
    await expect(
      page
        .locator(
          '.lq-story-wrap [data-testid="speech-line"], .lq-thread [data-testid="speech-line"]',
        )
        .first(),
    ).toBeVisible()

    await expect
      .poll(() =>
        page.evaluate(() => {
          const box = (sel: string): DOMRect =>
            document.querySelector(sel)!.getBoundingClientRect()
          const fig = box(
            '[data-testid="stage-figure"]:not(.lq-figure-leave-active)',
          )
          const stage = box('.lq-stage')
          const words = [
            ...document.querySelectorAll(
              '.lq-line, .lq-story-wrap .lq-bubble, .lq-story-wrap .lq-portrait',
            ),
          ]
            .map((el) => el.getBoundingClientRect())
            .filter((r) => r.width > 0)
          // With a side each, the speech also keeps clear of the narrator's cards.
          const thread = document.querySelector('.lq-thread')
          return {
            cardsClear:
              !thread ||
              box('.lq-cards').right <= thread.getBoundingClientRect().left,
            upright: Math.abs(fig.width / fig.height - 3 / 4) < 0.01,
            tall: fig.height / stage.height > 0.4,
            notTooTall: fig.height / stage.height <= 0.601,
            atRight: Math.round(stage.right - fig.right),
            wordsClear:
              words.length > 0 && words.every((r) => r.right <= fig.left),
          }
        }),
      )
      .toEqual({
        cardsClear: true,
        upright: true,
        tall: true,
        notTooTall: true,
        atRight: 16,
        wordsClear: true,
      })

    // Once the dialog is over the portrait leaves, and the words stay.
    await expect(page.getByTestId('stage-figure')).toHaveCount(0, {
      timeout: 30_000,
    })
    await expect(
      page
        .locator(
          '.lq-story-wrap [data-testid="speech-line"], .lq-thread [data-testid="speech-line"]',
        )
        .first(),
    ).toBeVisible()
  })
}
