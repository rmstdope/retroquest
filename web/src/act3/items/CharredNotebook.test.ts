import { describe, it, expect } from 'vitest'
import { Game } from '@/engine'
import { Act3 } from '../Act3'
import { CharredNotebook } from './CharredNotebook'
import { expectMarkupWellFormed } from '@/testing/gameHelpers'

describe('CharredNotebook', () => {
  it('is a carriable item with the short name notebook', () => {
    const notebook = new CharredNotebook()
    expect(notebook.name).toBe('Charred Notebook')
    expect(notebook.shortName).toBe('notebook')
    expect(notebook.canBeCarried).toBe(true)
  })

  it('leaves the patient hand to the reading, not the description', () => {
    expect(new CharredNotebook().description).toBe(
      'A notebook burned nearly through. The cover is gone; the spine still holds.',
    )
  })

  it('shows the opening line, all three entries and the closing line', () => {
    const game = new Game([new Act3()])
    const text = new CharredNotebook().examine(game.state)
    expectMarkupWellFormed(text)
    expect(text).toContain(
      "Most of the notebook's pages have crumbled to flakes; three survive, in a neat and patient hand.",
    )
    expect(text).not.toContain('You open')
    expect(text).toContain('Lysa says I measure the light too carefully.')
    expect(text).toContain('The Wasting has reached Willowbrook.')
    expect(text).toContain('I have waited all my life.')
    expect(text).toContain(
      'The last entry is pressed so hard into the page that the pen has torn it.',
    )
    expect(text).toContain("The names in it are your parents'.")
    expect(text).toContain(
      'Aren says that is why it never misses. We set the third mirror today, and the whole terrace caught fire with it, the good kind.',
    )
    expect(text).toContain(
      'Aren sits up with her and pretends he is not afraid. They tell me to wait.',
    )
    expect(text.indexOf('Lysa says')).toBeLessThan(text.indexOf('The Wasting'))
  })

  it('reads the same every time and changes nothing but the moments found', () => {
    const game = new Game([new Act3()])
    const notebook = new CharredNotebook()
    const first = notebook.examine(game.state)
    const afterFirst = JSON.stringify(game.toSaveData())
    expect(notebook.examine(game.state)).toBe(first)
    expect(JSON.stringify(game.toSaveData())).toBe(afterFirst)
    expect(first).not.toContain('glow')
  })
})
