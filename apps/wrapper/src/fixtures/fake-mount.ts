// Test-only: what a fake mount sends a game besides `layout` and `settings`.

/** A mount's senders to a granted game (W-107), none of them recording. */
export const MOUNT_SENDS = Object.freeze({
  sound: (): void => {},
  money: (): void => {},
  autoplayPolicy: (): void => {},
  status: (): void => {},
  withdrawGrant: (): void => {},
});
