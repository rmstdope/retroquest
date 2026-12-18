// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import StageFigure from './StageFigure.vue'
import { useStageSpeechStore } from '@/stores/useStageSpeechStore'
import { useNarrationStore } from '@/stores/useNarrationStore'

const smith = { name: 'Blacksmith', src: '/blacksmith.png' }

function figure(
  props: Partial<{
    loaded: boolean
    away: boolean
    nobody: boolean
    over: boolean
  }> = {},
) {
  return mount(StageFigure, {
    props: {
      figure: props.nobody ? null : smith,
      loaded: props.loaded ?? true,
      away: props.away ?? false,
      over: props.over ?? false,
    },
  })
}

const at = (w: ReturnType<typeof figure>) =>
  w.find('[data-testid="stage-figure"]')

describe('StageFigure', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('stands the painting with the speaker’s name on its plate', () => {
    const w = figure()
    expect(w.get('img').attributes('src')).toBe('/blacksmith.png')
    expect(w.get('b').text()).toBe('Blacksmith')
  })

  it.each([
    [false, 'lq-figure'],
    [true, 'lq-figure-over'],
  ])('leaves a finished dialog (%s) by the transition %s', (over, name) => {
    const w = figure({ over })
    expect(w.find('transition-stub').attributes('name')).toBe(name)
  })

  it('stands nothing when nobody is speaking', () => {
    expect(at(figure({ nobody: true })).exists()).toBe(false)
  })

  it('is not shown until the painting has loaded', async () => {
    const w = figure({ loaded: false })
    expect(at(w).classes()).not.toContain('lq-figure-loaded')
    await w.setProps({ loaded: true })
    expect(at(w).classes()).toContain('lq-figure-loaded')
  })

  it('says when the painting loads, or fails to', async () => {
    const w = figure({ loaded: false })
    await w.get('img').trigger('load')
    await w.get('img').trigger('error')
    expect(w.emitted('load')).toEqual([['/blacksmith.png']])
    expect(w.emitted('error')).toEqual([['/blacksmith.png']])
  })

  it('raises no error when the painting loads or fails after the talk has ended', async () => {
    const errorHandler = vi.fn()
    const w = mount(StageFigure, {
      props: { figure: smith, loaded: false },
      global: { config: { errorHandler } },
    })
    const img = w.get('img').element
    await w.setProps({ figure: null })
    img.dispatchEvent(new Event('load'))
    img.dispatchEvent(new Event('error'))
    expect(errorHandler).not.toHaveBeenCalled()
  })

  it('reports the painting that finished, not the speaker who stands now', async () => {
    const w = figure({ loaded: false })
    const old = w.get('img').element
    await w.setProps({ figure: { name: 'Mira', src: '/mira.png' } })
    old.dispatchEvent(new Event('load'))
    old.dispatchEvent(new Event('error'))
    expect(w.emitted('load')).toEqual([['/blacksmith.png']])
    expect(w.emitted('error')).toEqual([['/blacksmith.png']])
  })

  it('is away while the words are hidden', () => {
    expect(at(figure({ away: true })).classes()).toContain('lq-figure-away')
    expect(at(figure()).classes()).not.toContain('lq-figure-away')
  })

  it('is decoration: not read out, and takes no focus', () => {
    const el = at(figure())
    expect(el.attributes('aria-hidden')).toBe('true')
    expect(el.find('button, a, [tabindex]').exists()).toBe(false)
  })

  it('hurries the words and taps the narration on a press, as the talk does', async () => {
    const w = figure()
    const reveal = vi.spyOn(useStageSpeechStore(), 'revealAll')
    const tap = vi.spyOn(useNarrationStore(), 'tap')
    await at(w).trigger('click')
    expect(reveal).toHaveBeenCalledOnce()
    expect(tap).toHaveBeenCalledOnce()
  })
})
