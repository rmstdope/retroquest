/**
 * Tests for the CI jobs that build the Windows and Mac copies of the desktop
 * game (rq-mfmu.6): every build of main carries both as downloads, and a copy
 * that cannot be built turns the build red.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

const WORKFLOW = readFileSync(
  new URL('../.github/workflows/ci.yml', import.meta.url),
  'utf8',
)

/** The text of the workflow job called `name`. */
function job(name: string): string {
  const block = WORKFLOW.split(/^ {4}(?=[\w-]+:$)/m).find((text) =>
    text.startsWith(`${name}:\n`),
  )
  if (block === undefined) {
    throw new Error(`expected a job called ${name}`)
  }
  return block
}

const COPIES = [
  {
    id: 'windows-copy',
    system: 'Windows',
    runner: 'ubuntu-latest',
    build: 'npm run desktop:windows',
    zip: '(cd dist-desktop/windows && zip -q -r "../$FILE" "Tales of Twinmoor")',
  },
  {
    id: 'mac-copy',
    system: 'Mac',
    runner: 'macos-latest',
    build: 'npm run desktop:mac',
    zip: 'ditto -c -k --keepParent "dist-desktop/mac/Tales of Twinmoor" "dist-desktop/$FILE"',
  },
]

describe.each(COPIES)(
  'ci.yml and the $system copy',
  ({ id, system, runner, build, zip }) => {
    it('is built on every push to main, and named in the run', () => {
      expect(job(id)).toContain(`\n        name: ${system} copy\n`)
      expect(job(id)).toContain(
        "\n        if: github.event_name == 'push' && github.ref == 'refs/heads/main'\n",
      )
      expect(job(id)).toContain(`runs-on: ${runner}\n`)
      expect(job(id)).toContain(`run: ${build}\n`)
    })

    it('zips the game’s folder under the release version', () => {
      expect(job(id)).toContain(
        `FILE="Tales-of-Twinmoor-$(node -p "require('./package.json').version")-${system}.zip"\n`,
      )
      expect(job(id)).toContain(zip)
    })

    it('keeps that zip, as it is, for 90 days', () => {
      const upload = job(id).split('uses: actions/upload-artifact@v7\n')[1]
      // `overwrite` deletes by `name`, which must therefore be the file's own.
      expect(upload).toContain('name: ${{ steps.zip.outputs.file }}\n')
      expect(upload).toContain(
        'path: web/dist-desktop/${{ steps.zip.outputs.file }}\n',
      )
      expect(upload).toContain('archive: false\n')
      expect(upload).toContain('if-no-files-found: error\n')
      expect(upload).toContain('retention-days: 90\n')
      expect(upload).toContain('overwrite: true\n')
    })

    it('turns the build red, and holds the release back, when it fails', () => {
      expect(job(id)).not.toContain('continue-on-error')
      expect(job('publish-image')).toMatch(
        new RegExp(`needs:[^\\]]*\\b${id}\\b`),
      )
    })
  },
)
