/**
 * How the player left the desktop game's window, kept in a small file beside the
 * saves so the next start opens the same way.
 */
import { readFileSync, writeFileSync } from 'node:fs'

/** How the window was left. The size is that of the window outside full screen. */
export interface WindowState {
  fullscreen: boolean
  maximized: boolean
  width?: number
  height?: number
}

/** The very first start: full screen. */
const FIRST_START: WindowState = { fullscreen: true, maximized: false }

/** Whether `value` can be a window's width or height. */
function isLength(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

/** The state `text` holds, or the first start's when it holds none. */
export function parseWindowState(text: string): WindowState {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ...FIRST_START }
  }
  const left = (data ?? {}) as Record<string, unknown>
  if (typeof left.fullscreen !== 'boolean') return { ...FIRST_START }
  const size =
    isLength(left.width) && isLength(left.height)
      ? { width: left.width, height: left.height }
      : {}
  return {
    fullscreen: left.fullscreen,
    maximized: left.maximized === true,
    ...size,
  }
}

/** The state kept in `file`, or the first start's when there is none. */
export function readWindowState(file: string): WindowState {
  try {
    return parseWindowState(readFileSync(file, 'utf8'))
  } catch {
    return { ...FIRST_START }
  }
}

/** Keep `state` in `file`. A failure only costs the next start its memory. */
export function writeWindowState(file: string, state: WindowState): void {
  try {
    writeFileSync(file, JSON.stringify(state))
  } catch (error) {
    console.error(error)
  }
}
