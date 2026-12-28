import { makeCode, stepAt, type Secret, type Working } from './totp.js'

/** Your phone: its own copy of the secret, and the time. It never talks to the site. */
export class Phone {
  readonly #secret: Secret
  constructor(secret: Secret) {
    this.#secret = secret.slice()
  }
  codeAt(now: number): Promise<Working> {
    return makeCode(this.#secret, stepAt(now))
  }
}

export type Answer = { accepted: true } | { accepted: false; why: 'not six digits' | 'already used' | 'wrong or too old' }

/**
 * A site that asks for a code. It takes the current code and the one just before it (RFC 6238 section 5.2), and never
 * the same one twice. `signIn` is told the code and nothing else: it has no way to know who is typing.
 */
export class Site {
  readonly #secret: Secret
  /** The newest step whose code has been accepted. That step and every earlier one are finished with. */
  #newest = -1
  constructor(secret: Secret) {
    this.#secret = secret.slice()
  }
  /** What the site works out for itself, shown on its screen in Steps 1 and 2. */
  codeAt(now: number): Promise<Working> {
    return makeCode(this.#secret, stepAt(now))
  }
  async signIn(code: string, now: number): Promise<Answer> {
    if (!/^[0-9]{6}$/.test(code)) return { accepted: false, why: 'not six digits' }
    const current = stepAt(now)
    const allowed = [current, current - 1].filter((step) => step >= 0)
    const codes = await Promise.all(allowed.map((step) => makeCode(this.#secret, step)))
    // Decided with no wait in between, so two sign-ins at the same moment cannot both use one code.
    const matches = codes.filter((made) => made.code === code)
    const fresh = matches.find((made) => made.step > this.#newest)
    if (fresh) {
      this.#newest = fresh.step
      return { accepted: true }
    }
    return { accepted: false, why: matches.length > 0 ? 'already used' : 'wrong or too old' }
  }
}

/** A copy of a site, run by somebody else. All it ever holds is what people type into it. */
export class FakePage {
  code = ''
  async type(code: string, realSite: Site, now: number): Promise<Answer> {
    this.code = code
    return realSite.signIn(this.code, now)
  }
}
