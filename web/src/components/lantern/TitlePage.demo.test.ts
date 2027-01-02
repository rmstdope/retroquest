// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import TitlePage from './TitlePage.vue'

vi.mock('@/demo', () => ({ isDemo: (): boolean => true }))

describe('TitlePage in the demo', () => {
  it('says it is the demo, in the subtitle and to a screen reader', () => {
    setActivePinia(createPinia())
    const w = mount(TitlePage)
    const dialog = w.get('[role="dialog"]')

    expect(w.get('.lq-subtitle').text()).toBe('Wardens of the Dawn · Demo')
    expect(w.get('.lq-demo-mark').text()).toBe('· Demo')
    expect(dialog.get(`#${dialog.attributes('aria-labelledby')}`).text()).toBe(
      'Tales of Twinmoor: Wardens of the Dawn · Demo',
    )
    w.unmount()
  })
})
