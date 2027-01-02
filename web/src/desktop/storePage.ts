/**
 * The full game's store page, which the demo's last page opens in Steam.
 * Nothing here imports Electron, so the decision is tested in plain node.
 */

/** What opening the page needs of Electron's `app` and `shell`. */
export interface StoreOpener {
  /** The name of the program that opens `url`'s scheme; '' when none does. */
  getApplicationNameForProtocol(url: string): string
  /** Opens `url` in that program; rejects when it cannot. */
  openExternal(url: string): Promise<void>
}

/**
 * Open the store page of Steam app `appId` in Steam; false when it cannot be
 * opened: no App ID was given when the game was built, no program takes
 * Steam's links, or opening failed.
 */
export async function openStorePage(
  appId: number | null,
  opener: StoreOpener,
): Promise<boolean> {
  if (appId === null) return false
  const url = `steam://store/${appId}`
  try {
    if (!opener.getApplicationNameForProtocol(url)) return false
    await opener.openExternal(url)
    return true
  } catch (error) {
    console.error('The store page could not be opened:', error)
    return false
  }
}
