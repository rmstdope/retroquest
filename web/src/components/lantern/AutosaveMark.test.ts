// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import AutosaveMark from './AutosaveMark.vue'
import { useGameStore } from '@/stores/useGameStore'

describe('AutosaveMark', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useFakeTimers()
  })
  afterEach(() => vi.useRealTimers())

  it('shows "↻ Saved" for about two seconds, unheard by a screen reader', async () => {
    const w = mount(AutosaveMark)
    expect(w.find('.lq-autosave').exists()).toBe(false)

    useGameStore().autosaved = { id: 1, ok: true }
    await w.vm.$nextTick()
    const mark = w.get('.lq-autosave')
    expect(mark.text().replace(/\s+/g, ' ')).toBe('↻ Saved')
    expect(mark.attributes('aria-hidden')).toBe('true')
    expect(mark.find('button').exists()).toBe(false)
    expect(mark.attributes('tabindex')).toBeUndefined()

    vi.advanceTimersByTime(2000)
    await w.vm.$nextTick()
    expect(w.find('.lq-autosave').exists()).toBe(false)
  })

  it('says politely, in red, that it could not autosave', async () => {
    const w = mount(AutosaveMark)
    useGameStore().autosaved = { id: 1, ok: false }
    await w.vm.$nextTick()

    const status = w.get('[role="status"]')
    expect(status.attributes('aria-live')).toBe('polite')
    const mark = status.get('.lq-autosave')
    expect(mark.classes()).toContain('lq-autosave-failed')
    expect(mark.attributes('aria-hidden')).toBeUndefined()
    expect(mark.get('[aria-hidden="true"]').text()).toBe('↻')
    expect(mark.text()).toContain("Couldn't autosave")
  })

  it('starts again for the next room instead of stacking', async () => {
    const w = mount(AutosaveMark)
    const game = useGameStore()
    game.autosaved = { id: 1, ok: true }
    await w.vm.$nextTick()
    vi.advanceTimersByTime(1500)

    game.autosaved = { id: 2, ok: true }
    await w.vm.$nextTick()
    vi.advanceTimersByTime(1500)
    await w.vm.$nextTick()
    expect(w.findAll('.lq-autosave')).toHaveLength(1)
  })
})
