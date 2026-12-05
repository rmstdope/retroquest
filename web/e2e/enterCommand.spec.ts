/**
 * The shared `enterCommand` helper itself, against a stand-in page: on a busy CI
 * runner the typing box can take seconds to come up after F1 (rq-p5w8), and the
 * helper must wait for it as long as any other assertion does.
 */
import { test, expect, enterCommand } from './fixtures'

/** How long the stand-in takes to bring its box up: longer than a slow runner was once allowed. */
const SLOW_BOX_MS = 3000

test('enterCommand waits for a typing box that is slow to come up', async ({
  page,
}): Promise<void> => {
  await page.setContent('<main></main>')
  await page.evaluate((delay) => {
    window.addEventListener('keydown', (event) => {
      if (event.key !== 'F1') return
      setTimeout(() => {
        const box = document.createElement('input')
        box.setAttribute('aria-label', 'Command')
        document.body.append(box)
      }, delay)
    })
  }, SLOW_BOX_MS)

  await enterCommand(page, 'use map')

  await expect(page.getByLabel('Command', { exact: true })).toHaveValue(
    'use map',
  )
})
