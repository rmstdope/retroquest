import { describe, expect, it } from 'vitest'
import { isSaveKey, SAVE_KEYS } from './saveKeys'

describe('saveKeys', () => {
  it('names every key a save is kept under', () => {
    expect([...SAVE_KEYS].sort()).toEqual([
      'retroquest_autosave',
      'retroquest_named_saves',
      'retroquest_save',
      'retroquest_save_meta',
      'retroquest_save_slots',
      'retroquest_save_story',
    ])
  })

  it('tells a save key from any other key', () => {
    for (const key of SAVE_KEYS) expect(isSaveKey(key)).toBe(true)
    expect(isSaveKey('retroquest_settings')).toBe(false)
    expect(isSaveKey('../retroquest_save')).toBe(false)
  })
})
