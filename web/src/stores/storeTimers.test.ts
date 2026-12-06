import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, disposePinia, setActivePinia } from 'pinia'
import { useAreaNamesStore } from './useAreaNamesStore'
import { useBeltStore } from './useBeltStore'
import { useFeedbackStore } from './useFeedbackStore'

/**
 * A store's timer ends with the store's scope: the test setup's promise that no
 * store callback fires into a later test holds only while every store that arms
 * a timer clears it in `onScopeDispose`.
 */
describe('stores and their timers', () => {
  it('every store that arms a timer ends it with its scope', () => {
    const here = import.meta.dirname
    const arming = readdirSync(here)
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
      .filter((file) =>
        /\bsetTimeout\(/.test(readFileSync(join(here, file), 'utf8')),
      )
    const unended = arming.filter(
      (file) =>
        !readFileSync(join(here, file), 'utf8').includes('onScopeDispose('),
    )
    expect(arming.length).toBeGreaterThan(0)
    expect(unended).toEqual([])
  })

  describe('after the pinia is disposed', () => {
    beforeEach(() => {
      setActivePinia(createPinia())
      vi.useFakeTimers()
    })
    afterEach(() => vi.useRealTimers())

    it('the area names have no timer left', () => {
      const pinia = createPinia()
      setActivePinia(pinia)
      useAreaNamesStore().bump()
      expect(vi.getTimerCount()).toBe(1)
      disposePinia(pinia)
      expect(vi.getTimerCount()).toBe(0)
    })

    it('the belt has no timer left', () => {
      const pinia = createPinia()
      setActivePinia(pinia)
      useBeltStore().light()
      expect(vi.getTimerCount()).toBe(1)
      disposePinia(pinia)
      expect(vi.getTimerCount()).toBe(0)
    })

    it('the feedback window has no patience timer left', () => {
      const pinia = createPinia()
      setActivePinia(pinia)
      useFeedbackStore().begin(new Promise<Blob | null>(() => {}))
      expect(vi.getTimerCount()).toBe(1)
      disposePinia(pinia)
      expect(vi.getTimerCount()).toBe(0)
    })
  })
})
