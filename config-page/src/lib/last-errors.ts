// Which PKJS error notes the settings page shows. Auth errors only matter while signed out;
// a send error stays visible until PKJS clears it after the next successful send.
export function visibleErrors({ signedIn, authError, sendError }: {
  signedIn: boolean
  authError: string
  sendError: string
}): { auth: string | null; send: string | null } {
  return {
    auth: !signedIn && authError ? authError : null,
    send: sendError || null,
  }
}
