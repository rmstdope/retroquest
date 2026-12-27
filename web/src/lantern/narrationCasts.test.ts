import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { NarrationManifest } from './narrationManifest'

/**
 * The recording tools' files, read from the repository: each act's script
 * (`tts/act<N>/script.json`, the game's) and the manifest of its recordings.
 *
 * Content Studio's own files (the cast, the pronunciations, each act's key-scene
 * directions) are the navigator's, set in the studio, and nothing here reads them.
 */
const TTS = new URL('../../../tts/', import.meta.url)
const AUDIO = new URL('../../public/audio/narration/', import.meta.url)

interface Line {
  id: string
  speaker: string
  text: string
}

/** Read one JSON file of an act's recording tools. */
function read<T>(act: number, file: string): T {
  return JSON.parse(
    readFileSync(new URL(`act${act}/${file}`, TTS), 'utf8'),
  ) as T
}

describe.each([1, 2, 3, 4])('the recordings of Act %i', (act) => {
  const script = read<Line[]>(act, 'script.json')

  it('has a heading and clips that fit its script', () => {
    const problems: string[] = []
    const keys = new Set(script.map((line) => line.id))
    const numeral = ['', 'I', 'II', 'III', 'IV'][act]
    const title = [
      '',
      'The Call to Adventure',
      'The Gathering Storm',
      'Trials and Revelations',
      'The Final Confrontation',
    ][act]

    if (
      !script.some((line) => line.text === `Act ${numeral} complete. ${title}.`)
    )
      problems.push(
        `the heading "Act ${numeral} complete. ${title}." is missing from the script`,
      )

    const manifestFile = new URL(`act${act}/manifest.json`, AUDIO)
    if (!existsSync(manifestFile)) {
      problems.push('manifest.json is missing')
    } else {
      const manifest = JSON.parse(
        readFileSync(manifestFile, 'utf8'),
      ) as NarrationManifest
      // A line with no recording yet is not a defect; a clip with no line is.
      for (const [key, clip] of Object.entries(manifest)) {
        if (!keys.has(key))
          problems.push(`clip for a line not in script: ${key}`)
        if (!existsSync(new URL(`act${act}/${clip.file}`, AUDIO)))
          problems.push(`clip file missing on disk: ${clip.file}`)
      }
      for (const line of script)
        if (manifest[line.id] && manifest[line.id]?.speaker !== line.speaker)
          problems.push(
            `clip in the wrong voice: ${line.id}: clip ${manifest[line.id]?.speaker}, script ${line.speaker}`,
          )
    }
    expect(problems).toEqual([])
  })
})

describe('the closing line of Act III', () => {
  it('is in the script', () => {
    const script = read<Line[]>(3, 'script.json')
    expect(script.map((line) => line.text)).toContain(
      "Your parents were Malakar's closest friends. " +
        'The Dragon says they are warded away, not dead.',
    )
  })
})

describe("Elior's journal in the Act I script", () => {
  it('is four lines, all in Elior’s voice', () => {
    const script = read<Line[]>(1, 'script.json')
    const openings = [
      'The storm kept me up half the night.',
      'When I slept, I dreamed.',
      'I knew that voice.',
      'When I woke, the tune was still going.',
    ]
    for (const opening of openings) {
      const line = script.find((entry) => entry.text.startsWith(opening))
      expect(line?.speaker).toBe('elior')
    }
  })
})

describe('lines the engine picks at random', () => {
  it('has every one of the four phantom whispers in the Act III script', () => {
    const openings = [
      'The phantoms turn toward you',
      'One of the phantoms stops in front of you',
      'The phantoms drift closer',
      'One of the phantoms reaches for a door',
    ]
    const script = read<Line[]>(3, 'script.json')
    for (const opening of openings)
      expect(script.some((line) => line.text.startsWith(opening))).toBe(true)
  })
})
