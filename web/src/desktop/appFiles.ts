/**
 * The files of the built game as the desktop shell serves them, on the app's own
 * origin. It answers as the web server does (deploy/Caddyfile), so the game
 * runs unchanged: its root-relative paths, its audio and its storage all work.
 */
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'

/** The scheme of the app's own origin. */
export const APP_SCHEME = 'app'
/** The host of the app's own origin. Saves belong to the origin: never change it. */
export const APP_HOST = 'retroquest'
/** Where the desktop game starts. */
export const APP_URL = `${APP_SCHEME}://${APP_HOST}/`

const CONTENT_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

/** The answer for a file the app does not have. */
function notFound(): Response {
  return new Response(null, { status: 404 })
}

/**
 * The file under `root` that `url` asks for, or null when it asks for nothing
 * the app serves. A path with no extension is the game itself.
 */
function fileFor(root: string, url: URL): string | null {
  if (url.host !== APP_HOST) return null
  let path: string
  try {
    path = decodeURIComponent(url.pathname)
  } catch {
    return null
  }
  const file = resolve(root, `.${extname(path) ? path : '/index.html'}`)
  return file.startsWith(resolve(root) + sep) ? file : null
}

/**
 * The first and last byte a `Range` header asks for in a file of `size` bytes:
 * null when it asks for no single range (the whole file is the answer), and
 * 'outside' when none of it is in the file.
 */
function byteRange(
  header: string | null,
  size: number,
): [number, number] | 'outside' | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? '')
  if (!match || (!match[1] && !match[2])) return null
  const [, from, to] = match
  // A range that runs backwards is no range at all (RFC 9110).
  if (from && to && Number(from) > Number(to)) return null
  const first = from ? Number(from) : Math.max(0, size - Number(to))
  const last = from && to ? Math.min(Number(to), size - 1) : size - 1
  return first <= last ? [first, last] : 'outside'
}

/** Answers a request on the app's origin from the built game in `root`. */
export async function appFileResponse(
  root: string,
  request: Request,
): Promise<Response> {
  const file = fileFor(root, new URL(request.url))
  if (!file) return notFound()
  let bytes: Buffer<ArrayBuffer>
  try {
    bytes = await readFile(file)
  } catch {
    return notFound()
  }
  const size = bytes.length
  const headers: Record<string, string> = {
    'Content-Type':
      CONTENT_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'Cache-Control': 'no-cache',
    'Accept-Ranges': 'bytes',
  }
  const range = byteRange(request.headers.get('range'), size)
  if (range === 'outside') {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${size}` },
    })
  }
  const body = range ? bytes.subarray(range[0], range[1] + 1) : bytes
  headers['Content-Length'] = String(body.length)
  if (range) headers['Content-Range'] = `bytes ${range[0]}-${range[1]}/${size}`
  return new Response(body, { status: range ? 206 : 200, headers })
}
