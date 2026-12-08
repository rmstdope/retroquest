import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { APP_URL, appFileResponse } from './appFiles'

const base = mkdtempSync(join(tmpdir(), 'rq-app-'))
const root = join(base, 'dist')
mkdirSync(join(root, 'assets'), { recursive: true })
mkdirSync(join(root, 'audio'))
writeFileSync(join(base, 'secret.txt'), 'secret')
writeFileSync(join(root, 'index.html'), '<title>game</title>')
writeFileSync(join(root, 'assets', 'index.js'), 'export {}')
writeFileSync(join(root, 'audio', 'a b.mp3'), '0123456789')
writeFileSync(join(root, 'assets', 'room.webp'), 'webp')
afterAll(() => rmSync(base, { recursive: true, force: true }))

/** The shell's answer to `path`, asked with `headers`. */
function get(
  path: string,
  headers: Record<string, string> = {},
): Promise<Response> {
  return appFileResponse(root, new Request(new URL(path, APP_URL), { headers }))
}

describe('appFileResponse', () => {
  it('serves the game at the root and for a path with no extension', async () => {
    for (const path of ['/', '/somewhere']) {
      const response = await get(path)
      expect(response.status).toBe(200)
      expect(response.headers.get('content-type')).toMatch(/^text\/html/)
      expect(await response.text()).toBe('<title>game</title>')
    }
  })

  it('names the type a module script needs', async () => {
    const response = await get('/assets/index.js')
    expect(response.headers.get('content-type')).toMatch(/^text\/javascript/)
  })

  it('names the type of a room thumbnail', async () => {
    const response = await get('/assets/room.webp')
    expect(response.headers.get('content-type')).toBe('image/webp')
  })

  it('ignores a range that runs backwards', async () => {
    const response = await get('/audio/a%20b.mp3', { range: 'bytes=5-2' })
    expect(response.status).toBe(200)
    expect(await response.text()).toBe('0123456789')
  })

  it('serves a whole sound, saying that ranges can be asked for', async () => {
    const response = await get('/audio/a%20b.mp3')
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('audio/mpeg')
    expect(response.headers.get('content-length')).toBe('10')
    expect(response.headers.get('accept-ranges')).toBe('bytes')
  })

  it.each([
    ['bytes=2-4', '234', 'bytes 2-4/10'],
    ['bytes=7-', '789', 'bytes 7-9/10'],
    ['bytes=-2', '89', 'bytes 8-9/10'],
    ['bytes=8-100', '89', 'bytes 8-9/10'],
  ])('answers %s with that part', async (range, body, contentRange) => {
    const response = await get('/audio/a%20b.mp3', { range })
    expect(response.status).toBe(206)
    expect(response.headers.get('content-range')).toBe(contentRange)
    expect(await response.text()).toBe(body)
  })

  it('refuses a range that starts past the end', async () => {
    const response = await get('/audio/a%20b.mp3', { range: 'bytes=10-' })
    expect(response.status).toBe(416)
    expect(response.headers.get('content-range')).toBe('bytes */10')
  })

  it.each(['/audio/missing.mp3', '/..%2Fsecret.txt', '/%E0%A4%A.png'])(
    'has nothing at %s',
    async (path) => {
      expect((await get(path)).status).toBe(404)
    },
  )

  it('serves only its own host', async () => {
    const request = new Request('app://elsewhere/index.html')
    expect((await appFileResponse(root, request)).status).toBe(404)
  })
})
