import { describe, expect, it } from 'vitest'
import { captionPlace, type CaptionSpace } from './captionPlace'

/** A wide, low window with the ring left of the middle. */
const space: CaptionSpace = {
  height: 213,
  ringTop: 192,
  ringLeft: 531,
  ringRight: 825,
  areaLeft: 0,
  areaRight: 1280,
}

describe('captionPlace', () => {
  it('leaves a caption that fits above the ring there', () => {
    expect(captionPlace({ ...space, height: 180 })).toBeNull()
  })

  it('puts a caption too tall for that beside the ring, on the wider side', () => {
    expect(captionPlace(space)).toEqual({ side: 'left', width: 519 })
    expect(captionPlace({ ...space, ringLeft: 100, ringRight: 394 })).toEqual({
      side: 'right',
      width: 874,
    })
  })

  it('counts the room from the edges of the area', () => {
    expect(captionPlace({ ...space, areaRight: 1500 })).toEqual({
      side: 'right',
      width: 663,
    })
  })
})
