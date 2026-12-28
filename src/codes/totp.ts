/**
 * The six digits, exactly as an authenticator app makes them: RFC 4226's HOTP, with the number of whole 30-second steps
 * since 1970 as its counter (RFC 6238). HMAC-SHA-1 is the browser's own; the truncation is written out here because it
 * is what the working shows.
 */
export const STEP_SECONDS = 30
export const SECRET_BYTES = 20

export type Secret = Uint8Array<ArrayBuffer>

export interface Working {
  step: number
  /** The 20-byte HMAC result. */
  mac: Uint8Array
  /** Where the four chosen bytes start, 0 to 15. */
  offset: number
  /** Those four bytes as a number, with the top bit cleared. */
  number: number
  code: string
}

export const newSecret = (): Secret => crypto.getRandomValues(new Uint8Array(SECRET_BYTES))

export const stepAt = (seconds: number): number => Math.floor(seconds / STEP_SECONDS)

export async function makeCode(secret: Secret, step: number, digits = 6): Promise<Working> {
  if (!Number.isSafeInteger(step) || step < 0) throw new RangeError('step must be a whole number, 0 or more')
  const counter = new Uint8Array(8)
  new DataView(counter.buffer).setBigUint64(0, BigInt(step))
  const key = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, counter))
  const offset = mac[19]! & 0x0f
  const number = new DataView(mac.buffer).getUint32(offset) & 0x7fffffff
  return { step, mac, offset, number, code: String(number % 10 ** digits).padStart(digits, '0') }
}

/** Checks this browser against a published example (RFC 4226 Appendix D, count 1) before anything is switched on. */
export async function codesWork(): Promise<boolean> {
  try {
    if (newSecret().length !== SECRET_BYTES) return false
    return (await makeCode(new TextEncoder().encode('12345678901234567890'), 1)).code === '287082'
  } catch {
    return false
  }
}
