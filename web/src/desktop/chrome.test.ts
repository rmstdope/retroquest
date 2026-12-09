import { describe, expect, it } from 'vitest'
import {
  editingShortcut,
  isExternalLink,
  isOwnPage,
  macMenu,
  withoutSystemFullScreenItem,
} from './chrome'

describe('the Mac menu bar', () => {
  const menus = macMenu('Tales of Twinmoor')

  it('has only the game menu and the Window menu, with the agreed lines', () => {
    expect(
      menus.map((menu) => [
        menu.label,
        (menu.submenu as { label?: string; role?: string }[]).map((item) => [
          item.label,
          item.role,
        ]),
      ]),
    ).toEqual([
      [
        'Tales of Twinmoor',
        [
          ['About Tales of Twinmoor', 'about'],
          ['Hide Tales of Twinmoor', 'hide'],
          ['Hide Others', 'hideOthers'],
          ['Quit Tales of Twinmoor', 'quit'],
        ],
      ],
      [
        'Window',
        [
          ['Minimise', 'minimize'],
          ['Full screen', 'togglefullscreen'],
        ],
      ],
    ])
  })

  it('names the agreed keys', () => {
    const keys = menus.flatMap((menu) =>
      (menu.submenu as { accelerator?: string }[]).map((i) => i.accelerator),
    )
    expect(keys).toEqual([
      undefined,
      'Command+H',
      'Alt+Command+H',
      'Command+Q',
      'Command+M',
      'Control+Command+F',
    ])
  })
})

describe('external links', () => {
  it.each(['https://github.com/rmstdope/content-studio', 'http://a.example'])(
    'sends %s to the browser',
    (url) => expect(isExternalLink(url)).toBe(true),
  )

  it.each(['app://retroquest/', 'file:///etc/passwd', 'nonsense'])(
    'does not send %s there',
    (url) => expect(isExternalLink(url)).toBe(false),
  )
})

describe("the game's own page", () => {
  it('may be loaded again, as Retry does', () => {
    expect(isOwnPage('app://retroquest/')).toBe(true)
  })

  it.each([
    'https://a.example',
    'app://elsewhere/',
    'file:///etc/passwd',
    'app://retroquest.example/',
  ])('is not %s', (url) => expect(isOwnPage(url)).toBe(false))
})

describe('editing keys without an Edit menu', () => {
  const press = (key: string, more: object = {}) =>
    editingShortcut({
      type: 'keyDown',
      key,
      meta: true,
      control: false,
      alt: false,
      shift: false,
      ...more,
    })

  it.each([
    ['c', 'copy'],
    ['v', 'paste'],
    ['x', 'cut'],
    ['a', 'selectAll'],
    ['z', 'undo'],
  ])('⌘%s is %s', (key, action) => expect(press(key)).toBe(action))

  it('⇧⌘Z redoes', () => {
    expect(press('Z', { shift: true })).toBe('redo')
  })

  it('leaves every other press alone', () => {
    expect(press('h')).toBeNull()
    expect(press('c', { meta: false })).toBeNull()
    expect(press('c', { control: true })).toBeNull()
    expect(press('c', { type: 'keyUp' })).toBeNull()
  })
})

describe('the system full screen menu item', () => {
  it('is switched off, so the Window menu keeps its one Full screen', () => {
    const set: unknown[][] = []
    withoutSystemFullScreenItem({
      setUserDefault: (...args: unknown[]) => set.push(args),
    })
    expect(set).toEqual([['NSFullScreenMenuItemEverywhere', 'boolean', false]])
  })
})
