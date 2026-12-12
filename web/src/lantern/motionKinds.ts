/**
 * The table of every kind of movement the renderer has, in the order the
 * studio lists them. A new kind is its module (`kinds/<kind>.ts`) and one
 * line here: its name, whether it lives on a drawn spot, its settings and how
 * it is made, stepped and drawn are declared in the module, and the kinds'
 * types, the manifest reader's list of spot kinds and the studio's effect
 * types are all derived from this table.
 */
import { dust } from './kinds/dust'
import { leaves } from './kinds/leaves'
import { embers } from './kinds/embers'
import { fireflies } from './kinds/fireflies'
import { mist } from './kinds/mist'
import { rain } from './kinds/rain'
import { water } from './kinds/water'
import { fire } from './kinds/fire'
import { smoke } from './kinds/smoke'
import { ripples } from './kinds/ripples'
import { heathaze } from './kinds/heathaze'
import { bubbles } from './kinds/bubbles'
import { glints } from './kinds/glints'
import { clouds } from './kinds/clouds'
import { stars } from './kinds/stars'
import { moonglow } from './kinds/moonglow'
import { lightning } from './kinds/lightning'
import { lightshafts } from './kinds/lightshafts'
import { lampglow } from './kinds/lampglow'
import { sway } from './kinds/sway'
import { pulse } from './kinds/pulse'
import { current } from './kinds/current'
import { drips } from './kinds/drips'
import { waver } from './kinds/waver'
import { shadows } from './kinds/shadows'
import { birds } from './kinds/birds'
import { sparkles } from './kinds/sparkles'

/** Every kind of movement, floating kinds first. */
export const MOTION_KINDS = [
  dust,
  leaves,
  embers,
  fireflies,
  mist,
  rain,
  water,
  fire,
  smoke,
  ripples,
  heathaze,
  bubbles,
  glints,
  clouds,
  stars,
  moonglow,
  lightning,
  lightshafts,
  lampglow,
  sway,
  pulse,
  current,
  drips,
  waver,
  shadows,
  birds,
  sparkles,
] as const

/** One entry of the table. */
export type AnyMotionKind = (typeof MOTION_KINDS)[number]
