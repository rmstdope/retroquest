import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'

/**
 * Room pictures reach dense screens sharp (rq-f417): the built game asks for
 * the half-size WebP on a screen of one device pixel to the CSS pixel and for
 * the full one on a screen of two, and for no room PNG. The pictures are the
 * real ones the build converted.
 */
for (const [ratio, folder] of [
  [1, 'images/generated/1920/'],
  [2, 'images/generated/'],
] as const) {
  test.describe(`on a ${ratio}x screen`, () => {
    test.use({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: ratio,
    })

    test(`the title picture comes from ${folder}`, async ({
      page,
    }): Promise<void> => {
      const asked = pictureRequests(page)
      const answered = page.waitForResponse(/title-screen\.webp$/)
      await page.goto('/')
      const response = await answered

      expect(response.status()).toBe(200)
      expect(response.headers()['content-type']).toBe('image/webp')
      expect(new URL(response.url()).pathname).toBe(
        `/${folder}title-screen.webp`,
      )
      await expect(page.locator('.lq-title-picture')).toHaveCSS(
        'background-image',
        new RegExp(`/${folder}title-screen\\.webp`),
      )
      expect(asked.filter((url) => url.endsWith('title-screen.png'))).toEqual(
        [],
      )
    })

    test(`a room's picture comes from ${folder}`, async ({
      page,
    }): Promise<void> => {
      const asked = pictureRequests(page)
      await page.goto('/')
      await page.getByRole('button', { name: 'Start', exact: true }).click()
      await page.locator('.lq-chapter-button').click()

      // The opening dream's picture, as the stage shows it.
      const picture = page.locator('.lq-stage-picture img.lq-pic-in')
      await expect(picture).toHaveAttribute(
        'src',
        `/${folder}act1-the-dream.webp`,
      )
      await expect
        .poll(() =>
          picture.evaluate((img: HTMLImageElement) => img.naturalWidth),
        )
        .toBeGreaterThan(0)
      expect(asked.filter((url) => url.endsWith('the-dream.png'))).toEqual([])
    })
  })
}

/** The addresses of the generated pictures the page asks for, as they are asked. */
function pictureRequests(page: Page): string[] {
  const asked: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/images/generated/')) asked.push(request.url())
  })
  return asked
}
