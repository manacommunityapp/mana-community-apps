/**
 * The name this install registers with for chat notifications. It comes from the push token, which is different
 * for every phone and every app, and is still known at sign-out, when the registration has to be removed.
 */
export function chatDeviceId(pushToken: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < pushToken.length; i++) {
    const c = pushToken.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return `push_${(a >>> 0).toString(16).padStart(8, '0')}${(b >>> 0).toString(16).padStart(8, '0')}`;
}
