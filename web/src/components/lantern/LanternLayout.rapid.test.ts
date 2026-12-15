// @vitest-environment jsdom
import { setAppStorage } from '@/storage/appStorage'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import LanternLayout from './LanternLayout.vue'
import { useGameStore } from '@/stores/useGameStore'
import { useSettingsStore } from '@/stores/useSettingsStore'
import { useSceneStore } from '@/stores/useSceneStore'
import { useBridge, type ActClass } from '@/composables/useBridge'
import { setPictureProbe } from '@/lantern/roomPicture'
import { Act1 } from '@/act1/Act1'
import { Game } from '@/engine'

/**
 * Moves typed with no pause between them (rq-okzd): whichever room the
 * player ends up in, its picture is on the stage once the changes are done.
 */
describe('LanternLayout: moves with no pause between them', () => {
  let w: VueWrapper

  /** Let every picture asked for load and every change of scene run out. */
  async function settle(): Promise<void> {
    for (let i = 0; i < 20; i++) {
      const loading = w.find('img.lq-loading')
      if (loading.exists()) await loading.trigger('load')
      await vi.advanceTimersByTimeAsync(500)
    }
  }

  /** Mount Act I with Elior in the village square on the laptop stage, the cottage's picture up. */
  async function square(): Promise<ReturnType<typeof useGameStore>> {
    const saved = new Game([new Act1()])
    saved.state.currentRoom = saved.state.allRooms.VillageSquare
    const save = saved.toSaveData()
    setAppStorage({
      getItem: (key: string): string | null =>
        key === 'retroquest_save' ? save : null,
      setItem: (): void => {},
      removeItem: (): void => {},
    })
    setPictureProbe(() => Promise.resolve(true))
    setActivePinia(createPinia())
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query.includes('min-width'),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    )
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue()
    const game = useGameStore()
    useSettingsStore().reduceMotion = 'off'
    game.setBridge(useBridge(async (): Promise<ActClass[]> => [Act1]))
    await game.initGame()
    game.dismissModal()
    game.showTitle = false
    w = mount(LanternLayout, { attachTo: document.body })
    await w.vm.$nextTick()
    await w.vm.$nextTick()
    await w.get('img.lq-loading').trigger('load')
    game.loadGame()
    await settle()
    return game
  }

  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    w.unmount()
    setPictureProbe(null)
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  const GAPS = [0, 1100]
  for (const gap of GAPS)
    for (const loadAfterMove of [true, false])
      it(`has the last room's picture up after moves ${gap} ms apart, loaded ${loadAfterMove ? 'at once' : 'late'}`, async () => {
        const game = await square()
        const scene = useSceneStore()
        for (const move of ['go east', 'go south', 'look']) {
          game.submitCommand(move)
          await vi.advanceTimersByTimeAsync(0)
          await w.vm.$nextTick()
          await w.vm.$nextTick()
          if (loadAfterMove) {
            const loading = w.find('img.lq-loading')
            if (loading.exists()) await loading.trigger('load')
          }
          await vi.advanceTimersByTimeAsync(gap)
        }
        await settle()
        expect(scene.turn).toBeNull()
        expect(game.roomName).toBe("Blacksmith's Forge")
        const src = w.get('img.lq-pic-in').attributes('src')
        expect(src).toBe(game.roomPicture)
      })
})
