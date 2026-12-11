/**
 * What the motion renderer can do: each effect type, whether it lives on a
 * drawn spot, and the settings it takes with their range and default. Kept
 * apart from the scene that draws them so both the scene and the manifest
 * reader can use it; `motionRenderer.ts` is the module the studio loads. The
 * list is not kept here: each kind declares its own entry in its module, and
 * the table `motionKinds.ts` gathers them.
 */
import { MOTION_KINDS } from './motionKinds'
import type { EffectSetting } from './motionKind'

export type { EffectSetting }

/** One kind of movement the renderer can draw. */
export interface EffectType {
  /** The key of the type in the manifest. */
  type: string
  /** What the studio calls it. */
  title: string
  /** Whether it needs a spot drawn on the picture (water, fire, smoke) rather than floating over the picture; a floating one may still be given shapes to play in. */
  spot: boolean
  /** The settings it takes. */
  settings: EffectSetting[]
  /**
   * Where a floating type plays when no shape is drawn for it, as shapes in
   * the form the manifest's `spot` uses (lists of `[x, y]` corners in picture
   * fractions), so the studio can show it and draw over it. Absent for the
   * types that need a drawn spot.
   */
  defaultSpot?: [number, number][][]
}

/** Every effect type the renderer has, with the settings each takes: the table of kinds, as the studio lists them. */
export const EFFECT_TYPES: readonly EffectType[] = MOTION_KINDS.map(
  (kind): EffectType => ({
    type: kind.type,
    title: kind.title,
    spot: kind.spot,
    settings: kind.settings,
    ...(kind.defaultSpot ? { defaultSpot: kind.defaultSpot } : {}),
  }),
)

/** The effect type `type`, or undefined when the renderer has none of that name. */
export function effectType(type: string): EffectType | undefined {
  return EFFECT_TYPES.find((t) => t.type === type)
}

/**
 * The value of setting `id` of effect `type` given the settings the manifest
 * carries: its default when missing or not a number, else clamped to the
 * setting's range; 1 for a setting the type does not take.
 */
export function settingValue(
  type: string,
  settings: Readonly<Record<string, number>> | undefined,
  id: string,
): number {
  const setting = effectType(type)?.settings.find((s) => s.id === id)
  if (!setting) return 1
  const value = settings?.[id]
  if (typeof value !== 'number' || !Number.isFinite(value))
    return setting.default
  return Math.min(setting.max, Math.max(setting.min, value))
}
