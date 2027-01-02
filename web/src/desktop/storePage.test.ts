import { describe, expect, it, vi } from 'vitest'
import { openStorePage } from './storePage'

function opener(program = 'Steam') {
  return {
    getApplicationNameForProtocol: vi.fn(() => program),
    openExternal: vi.fn(async (_url: string): Promise<void> => {}),
  }
}

describe('openStorePage', () => {
  it('opens the store page in Steam', async () => {
    const steam = opener()

    await expect(openStorePage(480, steam)).resolves.toBe(true)

    expect(steam.openExternal).toHaveBeenCalledWith('steam://store/480')
  })

  it('cannot without an App ID', async () => {
    const steam = opener()

    await expect(openStorePage(null, steam)).resolves.toBe(false)

    expect(steam.openExternal).not.toHaveBeenCalled()
  })

  it('cannot where nothing takes a Steam link', async () => {
    const none = opener('')

    await expect(openStorePage(480, none)).resolves.toBe(false)

    expect(none.openExternal).not.toHaveBeenCalled()
  })

  it('says when opening fails', async () => {
    const steam = opener()
    steam.openExternal.mockRejectedValue(new Error('no'))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(openStorePage(480, steam)).resolves.toBe(false)

    vi.restoreAllMocks()
  })
})
