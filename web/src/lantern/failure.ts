/**
 * What the game's answer says it refused: the words of its first `[failure]`
 * block that is a refusal, with the markup taken off, or null when the answer
 * refuses nothing. A block wholly wrapped in `[clue]` is narration (read aloud
 * and shown as text), not a refusal, so it is skipped. The press ring shows
 * these words beside a button the game would not carry out (rq-doxb). Knows
 * nothing of Vue or the game's state.
 */

/** The text of the first refusal (a `[failure]` block not wholly a clue) in `answer`, markup removed, or null. */
export function failureReason(answer: string): string | null {
  const blocks = answer.matchAll(/\[failure\]([\s\S]*?)\[\/failure\]/g)
  for (const block of blocks) {
    const inner = (block[1] ?? '').trim()
    if (/^\[clue\][\s\S]*\[\/clue\]$/.test(inner)) continue
    return inner.replace(/\[\/?[a-z_]+\]/g, '').trim()
  }
  return null
}
