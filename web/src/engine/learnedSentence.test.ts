import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const SOURCES = fileURLToPath(new URL('..', import.meta.url))

describe('the sentence that tells a spell was learned', () => {
  it('is typed out by no act', () => {
    const offenders = readdirSync(SOURCES, {
      recursive: true,
      encoding: 'utf8',
    })
      .filter((file) => /^act\d[\\/].*(?<!\.test)\.ts$/.test(file))
      .filter((file) =>
        readFileSync(join(SOURCES, file), 'utf8').includes('You have learned'),
      )
    expect(offenders).toEqual([])
  })
})
