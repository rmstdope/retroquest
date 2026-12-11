import { describe, expect, it } from 'vitest'
import {
  BREATH_MS,
  CROSS_MS,
  STREAK_COUNT,
  beamPhase,
  breathLevel,
  liftTowardsLight,
  streakBoost,
  streakCentres,
} from './lightShafts'

describe('breathLevel', () => {
  it('breathes once every six seconds at speed 1, between dim and full', () => {
    expect(BREATH_MS).toBe(6000)
    expect(breathLevel(0, 1, 0)).toBeCloseTo(breathLevel(6000, 1, 0))
    const levels = Array.from({ length: 60 }, (_, i) =>
      breathLevel(i * 100, 1, 0),
    )
    expect(Math.max(...levels)).toBeCloseTo(1, 1)
    expect(Math.min(...levels)).toBeGreaterThan(0.1)
    expect(Math.min(...levels)).toBeLessThan(0.5)
  })

  it('breathes twice as fast at speed 2, and out of step with another phase', () => {
    expect(breathLevel(1000, 2, 0)).toBeCloseTo(breathLevel(2000, 1, 0))
    expect(breathLevel(1500, 1, 0)).not.toBeCloseTo(breathLevel(1500, 1, 2))
  })
})

describe('streakCentres', () => {
  it('is three streaks, each crossing the beam in fourteen seconds at speed 1', () => {
    expect(CROSS_MS).toBe(14000)
    expect(STREAK_COUNT).toBe(3)
    const now = streakCentres(0, 1, 0)
    expect(now).toHaveLength(3)
    const later = streakCentres(CROSS_MS, 1, 0)
    now.forEach((c, i) => expect(later[i]).toBeCloseTo(c))
    const part = streakCentres(CROSS_MS / 4, 1, 0)
    expect(part[0]).toBeCloseTo((now[0] + 0.25) % 1)
  })

  it('drifts in one direction, sideways, at a speed that follows Speed', () => {
    expect(streakCentres(3500, 2, 0)[1]).toBeCloseTo(
      streakCentres(7000, 1, 0)[1],
    )
  })
})

describe('streakBoost', () => {
  it('is highest at a streak and nothing far from every streak', () => {
    expect(streakBoost(0.5, [0.5])).toBeCloseTo(1)
    expect(streakBoost(0.9, [0.5])).toBe(0)
    expect(streakBoost(0.52, [0.5])).toBeGreaterThan(0)
  })

  it('fades a streak out at the beam sides so it never pops', () => {
    expect(streakBoost(0.01, [0.01])).toBeLessThan(0.2)
    expect(streakBoost(0.99, [0.99])).toBeLessThan(0.2)
  })
})

describe('liftTowardsLight', () => {
  it('lightens a colour towards white, keeping its hue order', () => {
    const [r, g, b] = liftTowardsLight([200, 20, 20])
    expect(r).toBeGreaterThan(200)
    expect(g).toBeGreaterThan(20)
    expect(r).toBeGreaterThan(g)
    expect(b).toBeLessThanOrEqual(255)
    expect(liftTowardsLight([255, 255, 255])).toEqual([255, 255, 255])
  })

  it('keeps a muted pane colour readable as colour, not as near-white', () => {
    const [r, g, b] = liftTowardsLight([186, 130, 130])
    expect(r - g).toBeGreaterThan(40)
    expect(r - b).toBeGreaterThan(40)
    const [r2, , b2] = liftTowardsLight([120, 130, 190])
    expect(b2 - r2).toBeGreaterThan(50)
  })
})

describe('beamPhase', () => {
  /** The millisecond within one breath at which a beam of this phase peaks. */
  const peakMs = (phase: number): number => {
    let best = 0
    for (let ms = 0; ms < BREATH_MS; ms += 10)
      if (breathLevel(ms, 1, phase) > breathLevel(best, 1, phase)) best = ms
    return best
  }

  it('puts the first two beams half a breath apart', () => {
    expect(beamPhase(0)).toBe(0)
    expect(beamPhase(1)).toBeCloseTo(Math.PI)
  })

  it('keeps any two of the first four beams at least 1.5 s apart at speed 1', () => {
    for (let a = 0; a < 4; a++)
      for (let b = a + 1; b < 4; b++) {
        const gap = Math.abs(peakMs(beamPhase(a)) - peakMs(beamPhase(b)))
        expect(Math.min(gap, BREATH_MS - gap)).toBeGreaterThanOrEqual(1490)
      }
  })
})
