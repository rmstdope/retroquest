import { describe, it, expect } from 'vitest'
import { PICTURE_SPACE, isRoomPictureName } from './pictureFiles'
import { IMAGE_HEIGHT, IMAGE_WIDTH } from './imageLists'

describe('PICTURE_SPACE', () => {
  it('stays 1920 by 1080 whatever size the files are', () => {
    expect(PICTURE_SPACE).toEqual({ width: 1920, height: 1080 })
    expect([IMAGE_WIDTH, IMAGE_HEIGHT]).toEqual([
      PICTURE_SPACE.width * 2,
      PICTURE_SPACE.height * 2,
    ])
  })
})

describe('isRoomPictureName', () => {
  it.each([
    'act1-riverbank',
    'act1-abandoned-shed-inside',
    'act1-riverbank.mothers-letter-appears',
    'title-screen',
    'title-screen.lamp',
  ])('takes the room picture or patch %s', (name) => {
    expect(isRoomPictureName(name)).toBe(true)
  })

  it.each([
    'act1-portrait-deer',
    'portrait-mira',
    'portrait-elior',
    'item-bread',
    'spell-light',
  ])('leaves %s as it is', (name) => {
    expect(isRoomPictureName(name)).toBe(false)
  })
})
