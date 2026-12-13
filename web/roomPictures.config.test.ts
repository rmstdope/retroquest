import { describe, it, expect } from 'vitest'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  writeFileSync,
  utimesSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { roomPictureServer, roomPicturesPlugin } from './roomPictures.config'

interface Emitted {
  fileName: string
  source: Uint8Array
}

/** A half-transparent picture of `width` x `height`, as a PNG. */
function png(width: number, height: number, red = 200): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: red, g: 40, b: 40, alpha: 0.5 },
    },
  })
    .png()
    .toBuffer()
}

/** A folder holding pictures of the given names and widths. */
async function folder(files: Record<string, number>): Promise<string> {
  const dir = mkdtempSync(join(tmpdir(), 'rooms-'))
  for (const [name, width] of Object.entries(files)) {
    writeFileSync(join(dir, name), await png(width, (width * 9) / 16))
  }
  return dir
}

/** Runs the plugin's generateBundle against `dir` and returns what it emitted. */
async function emitted(dir: string): Promise<Emitted[]> {
  const out: Emitted[] = []
  const hook = roomPicturesPlugin(dir).generateBundle as (this: {
    emitFile: (file: Emitted & { type: string }) => void
  }) => Promise<void>
  await hook.call({ emitFile: (file) => out.push(file) })
  return out.sort((a, b) => a.fileName.localeCompare(b.fileName))
}

/** The pixel width, format and transparency of a picture. */
async function read(
  source: Uint8Array,
): Promise<[number | undefined, string | undefined, boolean | undefined]> {
  const { width, format, hasAlpha } = await sharp(source).metadata()
  return [width, format, hasAlpha]
}

describe('roomPicturesPlugin', () => {
  it('emits a full and a half WebP of every room picture and patch, and nothing of the rest', async () => {
    const dir = await folder({
      'act1-forge.png': 4096,
      'act1-forge.lamp.png': 4096,
      'act1-portrait-deer.png': 480,
      'item-bread.png': 256,
    })
    const files = await emitted(dir)
    expect(files.map((f) => f.fileName)).toEqual([
      'images/generated/1920/act1-forge.lamp.webp',
      'images/generated/1920/act1-forge.webp',
      'images/generated/act1-forge.lamp.webp',
      'images/generated/act1-forge.webp',
    ])
    expect(await read(files[0].source)).toEqual([1920, 'webp', true])
    expect(await read(files[3].source)).toEqual([3840, 'webp', true])
  })

  it('never enlarges a picture the studio made small', async () => {
    const dir = await folder({ 'title-screen.png': 960 })
    const files = await emitted(dir)
    for (const file of files) {
      expect((await read(file.source))[0]).toBe(960)
    }
  })

  it('leaves no room PNG in the built game', async () => {
    const dir = await folder({ 'act1-forge.png': 160, 'item-bread.png': 160 })
    const out = mkdtempSync(join(tmpdir(), 'dist-'))
    mkdirSync(join(out, 'images', 'generated'), { recursive: true })
    for (const name of ['act1-forge.png', 'item-bread.png']) {
      writeFileSync(join(out, 'images', 'generated', name), 'copied')
    }
    const plugin = roomPicturesPlugin(dir)
    ;(plugin.configResolved as (config: unknown) => void)({
      root: out,
      build: { outDir: '.' },
    })
    const generate = plugin.generateBundle as (this: {
      emitFile: () => void
    }) => Promise<void>
    await generate.call({ emitFile: () => {} })
    ;(plugin.closeBundle as () => void)()
    expect(existsSync(join(out, 'images/generated/act1-forge.png'))).toBe(false)
    expect(existsSync(join(out, 'images/generated/item-bread.png'))).toBe(true)
  })
})

describe('roomPicturesPlugin on a dev server', () => {
  // Vite calls closeBundle when the dev server stops, too.
  it('leaves the built game alone when nothing was built', async () => {
    const dir = await folder({ 'act1-forge.png': 160 })
    const out = mkdtempSync(join(tmpdir(), 'dist-'))
    mkdirSync(join(out, 'images', 'generated'), { recursive: true })
    writeFileSync(join(out, 'images/generated/act1-forge.png'), 'copied')
    const plugin = roomPicturesPlugin(dir)
    ;(plugin.configResolved as (config: unknown) => void)({
      root: out,
      build: { outDir: '.' },
    })
    ;(plugin.closeBundle as () => void)()
    expect(existsSync(join(out, 'images/generated/act1-forge.png'))).toBe(true)
  })
})

describe('roomPictureServer', () => {
  it('answers a WebP address from the PNG, at the size the address names', async () => {
    const serve = roomPictureServer(await folder({ 'act1-forge.png': 4096 }))
    const full = await serve('/images/generated/act1-forge.webp?t=1')
    const half = await serve('/images/generated/1920/act1-forge.webp')
    expect(full && (await read(full))[0]).toBe(3840)
    expect(half && (await read(half))[0]).toBe(1920)
  })

  it('has no answer for a picture not made, another file or a way out of the folder', async () => {
    const serve = roomPictureServer(
      await folder({ 'item-bread.png': 64, 'act1-forge.png': 64 }),
    )
    for (const url of [
      '/images/generated/act1-mill.webp',
      '/images/generated/item-bread.webp',
      '/images/generated/act1-forge.png',
      '/images/generated/act1-..%2F..%2Fsecret.webp',
      '/images/generated/thumbs/act1-forge.webp',
    ]) {
      expect(await serve(url)).toBeNull()
    }
  })

  it('converts a picture again once the studio has written it anew', async () => {
    const dir = await folder({ 'act1-forge.png': 64 })
    const serve = roomPictureServer(dir)
    const first = await serve('/images/generated/act1-forge.webp')
    writeFileSync(join(dir, 'act1-forge.png'), await png(128, 72))
    utimesSync(join(dir, 'act1-forge.png'), new Date(), new Date(2030, 0))
    const second = await serve('/images/generated/act1-forge.webp')
    expect(first && (await read(first))[0]).toBe(64)
    expect(second && (await read(second))[0]).toBe(128)
  })
})
