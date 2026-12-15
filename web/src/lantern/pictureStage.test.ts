import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSceneStore } from '@/stores/useSceneStore'
import {
  forgetMissing,
  pictureUp,
  recordFact,
  stepFor,
  type PictureFacts,
} from './pictureStage'

describe('pictureStage facts', () => {
  it('records a fact once and keeps the same facts for a repeat', () => {
    const once = recordFact({}, 'a.png', 'loaded')
    expect(once).toEqual({ 'a.png': 'loaded' })
    expect(recordFact(once, 'a.png', 'loaded')).toBe(once)
  })

  it('forgets only a missing picture, so it is asked for again', () => {
    const facts: PictureFacts = { 'a.png': 'missing', 'b.png': 'loaded' }
    expect(forgetMissing(facts, 'a.png')).toEqual({ 'b.png': 'loaded' })
    expect(forgetMissing(facts, 'b.png')).toBe(facts)
  })

  it('puts a loaded target up and the backdrop for any other', () => {
    const facts: PictureFacts = { 'a.png': 'loaded', 'b.png': 'missing' }
    expect(pictureUp('a.png', facts)).toBe('a.png')
    expect(pictureUp('b.png', facts)).toBe('')
    expect(pictureUp('c.png', facts)).toBe('')
    expect(pictureUp('', facts)).toBe('')
  })
})

describe('stepFor', () => {
  const base = {
    src: 'a.png',
    shown: '',
    fact: 'loaded' as const,
    changing: false,
    ready: null,
  }
  it('does nothing before the loader has said, or with no picture asked for', () => {
    expect(stepFor({ ...base, fact: undefined })).toBe('none')
    expect(stepFor({ ...base, src: '' })).toBe('none')
  })
  it('fades a loaded picture in unless it is up, and drops a missing one', () => {
    expect(stepFor(base)).toBe('fade')
    expect(stepFor({ ...base, shown: 'a.png' })).toBe('none')
    expect(stepFor({ ...base, fact: 'missing' })).toBe('absent')
  })
  it('tells a change of scene once, whether the picture was loaded now or before', () => {
    expect(stepFor({ ...base, changing: true })).toBe('ready')
    expect(stepFor({ ...base, changing: true, shown: 'a.png' })).toBe('ready')
    expect(stepFor({ ...base, changing: true, fact: 'missing' })).toBe('absent')
    expect(stepFor({ ...base, changing: true, ready: true })).toBe('none')
  })
})

/**
 * The stage's glue, without its component: the same decisions, over the real
 * scene store, with no patches to wait for. `ask` is the room asking for a
 * picture, `begin` a change of scene toward it.
 */
function stage() {
  const scene = useSceneStore()
  let facts: PictureFacts = {}
  let src = ''
  let shown = ''
  const settle = (): void => {
    const next = src
    const step = stepFor({
      src,
      shown,
      fact: facts[src],
      changing: scene.turn !== null,
      ready: scene.ready,
    })
    if (step === 'ready') scene.targetReady(true)
    else if (step === 'fade' && src === next) shown = next
    else if (step === 'absent') {
      if (scene.turn !== null) scene.targetReady(false)
      else shown = ''
    }
  }
  const putInPlace = (): void => {
    if (scene.phase === 'in' || scene.phase === 'idle')
      shown = pictureUp(scene.target, facts)
  }
  return {
    scene,
    get shown() {
      return shown
    },
    begin(turn: number, room: string): void {
      scene.begin(turn, room, () => {})
      src = room
      putInPlace()
      settle()
    },
    ask(room: string): void {
      src = room
      facts = forgetMissing(facts, room)
      settle()
    },
    load(room: string): void {
      const known = facts
      facts = recordFact(facts, room, 'loaded')
      if (facts !== known) settle()
    },
    skip(): void {
      scene.skip()
      putInPlace()
      settle()
    },
  }
}

describe('the orders of begin, load, skip and begin again', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('ends with the last room up when the loads come in the order of the moves', () => {
    const s = stage()
    s.begin(1, 'a.png')
    s.load('a.png')
    s.skip()
    s.begin(2, 'b.png')
    s.load('b.png')
    s.skip()
    expect(s.shown).toBe('b.png')
  })

  it('ends with the last room up when the loads come after the skips', () => {
    const s = stage()
    s.begin(1, 'a.png')
    s.skip()
    s.begin(2, 'b.png')
    s.skip()
    s.load('a.png')
    s.load('b.png')
    expect(s.shown).toBe('b.png')
  })

  it('ends with the last room up when an earlier room loads late and again', () => {
    const s = stage()
    s.begin(1, 'a.png')
    s.begin(2, 'b.png')
    s.load('b.png')
    s.load('a.png')
    s.load('a.png')
    s.load('b.png')
    s.skip()
    expect(s.shown).toBe('b.png')
  })

  it('ends with the room up when a change asks for the picture already up', () => {
    const s = stage()
    s.begin(1, 'a.png')
    s.load('a.png')
    s.skip()
    s.begin(2, 'b.png')
    s.begin(3, 'a.png')
    s.skip()
    expect(s.shown).toBe('a.png')
  })

  it('ends with the room up when the change asks for it again after another room', () => {
    const s = stage()
    s.begin(1, 'a.png')
    s.load('a.png')
    s.begin(2, 'b.png')
    s.load('b.png')
    s.begin(3, 'a.png')
    s.skip()
    expect(s.shown).toBe('a.png')
    expect(s.scene.turn).toBeNull()
  })

  it('ends with the backdrop when the last room has no picture there', () => {
    const s = stage()
    s.begin(1, 'a.png')
    s.load('a.png')
    s.skip()
    s.begin(2, 'b.png')
    s.skip()
    expect(s.shown).toBe('')
  })
})
