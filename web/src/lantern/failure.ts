/**
 * What the game's answer says it refused: the words of its first `[failure]`
 * line, with the markup taken off, or null when the answer refuses nothing.
 * The press ring shows these words beside a button the game would not carry
 * out (rq-doxb). Knows nothing of Vue or the game's state.
 */

/** The text inside the first `[failure]…[/failure]` of `answer`, markup removed, or null. */
export function failureReason(answer: string): string | null {
  const match = /\[failure\]([\s\S]*?)\[\/failure\]/.exec(answer)
  if (!match) return null
  return (match[1] ?? '').replace(/\[\/?[a-z_]+\]/g, '').trim()
}
