/**
 * What the stage knows of the room pictures, and what it does about it, as
 * plain data. A picture's URL is `loaded` or `missing` once its loader has
 * said so (and nothing before), so a load event only records a fact and a late
 * or repeated one is harmless. `stepFor` decides, from that and the scene's
 * state, what the stage does about the picture the room asks for; `pictureUp`
 * decides which picture a change of scene puts in place. `StagePicture.vue`
 * keeps the facts and carries the steps out; nothing here knows of the
 * component, the scene store or the clock.
 */

/** What a picture's loader has said: it loaded, or the file is not there. */
export type PictureFact = 'loaded' | 'missing'

/** The facts known of the pictures, by URL; a URL not in it has not been heard from. */
export type PictureFacts = Readonly<Record<string, PictureFact>>

/**
 * What the stage does about the picture the room asks for: `none` (nothing
 * to do), `ready` (a change of scene is waiting for it: tell it, once the
 * patches are there), `fade` (no change of scene: it fades in over the shown
 * one, once the patches are there) or `absent` (it is not there: the backdrop).
 */
export type StageStep = 'none' | 'ready' | 'fade' | 'absent'

/** What `stepFor` decides from. */
export interface StageSituation {
  /** The picture the room asks for ('' for the backdrop). */
  src: string
  /** The picture that is up ('' for the backdrop). */
  shown: string
  /** What is known of `src`; undefined while its loader has not said. */
  fact: PictureFact | undefined
  /** Whether a change of scene is under way. */
  changing: boolean
  /** The scene's answer for the picture it waits for: loaded (true), missing (false) or not known (null). */
  ready: boolean | null
}

/** The facts with `url` recorded as `fact`; the same facts when it already was. */
export function recordFact(
  facts: PictureFacts,
  url: string,
  fact: PictureFact,
): PictureFacts {
  return facts[url] === fact ? facts : { ...facts, [url]: fact }
}

/** The facts without `url`, so that a picture that was missing is asked for again. */
export function forgetMissing(facts: PictureFacts, url: string): PictureFacts {
  if (facts[url] !== 'missing') return facts
  const { [url]: _gone, ...rest } = facts
  return rest
}

/** What the stage does about the picture the room asks for, from what is known of it and the scene's state. */
export function stepFor(now: StageSituation): StageStep {
  if (!now.src || now.fact === undefined) return 'none'
  if (now.changing) {
    if (now.ready !== null) return 'none'
    return now.fact === 'loaded' ? 'ready' : 'absent'
  }
  if (now.fact === 'missing') return 'absent'
  return now.shown === now.src ? 'none' : 'fade'
}

/** The picture a change of scene puts in place for its `target`: that picture if it has loaded, else the backdrop (''). */
export function pictureUp(target: string, facts: PictureFacts): string {
  return target && facts[target] === 'loaded' ? target : ''
}
