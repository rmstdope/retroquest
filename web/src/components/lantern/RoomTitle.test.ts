// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, nextTick } from 'vue'
import { useRoomTitleStore } from '@/stores/useRoomTitleStore'
import RoomTitle from './RoomTitle.vue'

/** The title on a stage with one story card, which starts `cardTop` px down. */
const Stage = defineComponent({
  components: { RoomTitle },
  props: { cardTop: { type: Number, required: true } },
  template: `<main class="lq-main">
    <div data-lq-clip><p data-lq-obstacle="card" :data-top="cardTop"></p></div>
    <RoomTitle />
  </main>`,
})

/** jsdom lays nothing out: the stage, the card and the title's words as a low window has them. */
function box(this: Element): DOMRect {
  const card = this.closest('[data-top]')
  if (card) {
    const top = Number(card.getAttribute('data-top'))
    return new DOMRect(0, top, 1280, 400 - top)
  }
  if (this.matches('[data-lq-clip]')) return new DOMRect(0, 0, 1280, 400)
  if (this.matches('.lq-room-title > span'))
    return new DOMRect(550, 144, 180, 65)
  return new DOMRect(0, 0, 1280, 465)
}

let wrapper: VueWrapper | undefined

/** Put the title up over a card at `cardTop` and let a frame pass. */
async function titled(cardTop: number): Promise<HTMLElement | null> {
  wrapper = mount(Stage, {
    props: { cardTop },
    attachTo: document.body,
    global: { stubs: { transition: false } },
  })
  useRoomTitleStore().greet('Village Chapel')
  await nextTick()
  const title = document.querySelector<HTMLElement>('.lq-room-title')
  vi.advanceTimersToNextFrame()
  return title
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.useFakeTimers()
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(box)
})

afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('RoomTitle among the story cards', () => {
  it('stands in its resting place above no card', async () => {
    const title = await titled(300)
    expect(title?.style.translate).toMatch(/^0px( 0px)?$/)
  })

  it('rises above a card that reaches its words', async () => {
    const title = await titled(153)
    expect(title?.style.translate).toBe('0px -64px')
  })

  it('starts another room from its resting place', async () => {
    const title = await titled(153)
    await wrapper?.setProps({ cardTop: 300 })
    useRoomTitleStore().greet('Village Square')
    await nextTick()
    vi.advanceTimersToNextFrame()
    expect(title?.style.translate).toMatch(/^0px( 0px)?$/)
  })

  it('goes at once, settling into the corner, where there is no room above the card', async () => {
    const title = await titled(60)
    expect(title?.style.visibility).toBe('hidden')
    expect(useRoomTitleStore().name).toBeNull()
  })
})
