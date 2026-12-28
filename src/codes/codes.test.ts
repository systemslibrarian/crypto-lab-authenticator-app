import { describe, expect, it } from 'vitest'

import { FakePage, Phone, Site } from './people.js'
import { codesWork, makeCode, newSecret, stepAt } from './totp.js'

/** Expected values are copied from RFC 4226 Appendix D and RFC 6238 Appendix B. None comes from the lab's own code. */

const RFC = new TextEncoder().encode('12345678901234567890')
const OTHER = new TextEncoder().encode('ABCDEFGHIJKLMNOPQRST')
const TIMES = [59, 1111111109, 1111111111, 1234567890, 2000000000, 20000000000]
const code = async (secret: Uint8Array<ArrayBuffer>, now: number): Promise<string> => (await makeCode(secret, stepAt(now))).code

describe('published examples', () => {
  it('rfc 4226 appendix d', async () => {
    const made = await Promise.all(Array.from({ length: 10 }, (_, count) => makeCode(RFC, count)))
    expect(made.map((one) => one.code)).toEqual(['755224', '287082', '359152', '969429', '338314', '254676', '287922', '162583', '399871', '520489'])
    // The first row of Table 1 and of Table 2, so the working on the page is checked and not only the answer.
    expect(Buffer.from(made[0]!.mac).toString('hex')).toBe('cc93cf18508d94934c64b65d8ba7667fb7cde4b0')
    expect(made[0]).toMatchObject({ offset: 0, number: 1284755224 })
    expect(made[1]!.number).toBe(1094287082)
  })

  it('rfc 6238 appendix b', async () => {
    const made = await Promise.all(TIMES.map((time) => makeCode(RFC, stepAt(time), 8)))
    expect(made.map((one) => one.code)).toEqual(['94287082', '07081804', '14050471', '89005924', '69279037', '65353130'])
  })

  it('six digits are the last six of eight, leading zeros kept', async () => {
    expect(await Promise.all(TIMES.map((time) => code(RFC, time)))).toEqual(['287082', '081804', '050471', '005924', '279037', '353130'])
  })
})

describe('the clock', () => {
  it('boundary: 29 and 30 are different steps, 30 and 59 are the same', () => {
    expect([0, 29, 30, 59, 60].map(stepAt)).toEqual([0, 0, 1, 1, 2])
  })
})

describe('the site', () => {
  const now = 1111111109

  it('accepts current and previous only', async () => {
    const at = async (shift: number): Promise<boolean> => (await new Site(RFC).signIn(await code(RFC, now + shift), now)).accepted
    expect(await at(0)).toBe(true)
    expect(await at(-30)).toBe(true)
    expect(await at(-60)).toBe(false)
    expect(await at(-120)).toBe(false)
    expect(await at(30)).toBe(false)
  })

  it('one use: the same code is refused the second time, and so is the one before it', async () => {
    const site = new Site(RFC)
    expect(await site.signIn('081804', now)).toEqual({ accepted: true })
    expect(await site.signIn('081804', now)).toEqual({ accepted: false, why: 'already used' })
    expect(await site.signIn(await code(RFC, now - 30), now)).toEqual({ accepted: false, why: 'already used' })
    expect(await site.signIn('050471', now + 2)).toEqual({ accepted: true })
  })

  it('one use holds when both sign-ins arrive together', async () => {
    const site = new Site(RFC)
    const both = await Promise.all([site.signIn('081804', now), site.signIn('081804', now)])
    expect(both.filter((answer) => answer.accepted)).toHaveLength(1)
  })

  it('other site: a code made with a different secret is refused', async () => {
    const library = await new Phone(OTHER).codeAt(now)
    expect(library.code).not.toBe('081804')
    expect(await new Site(RFC).signIn(library.code, now)).toEqual({ accepted: false, why: 'wrong or too old' })
    expect(await new Site(OTHER).signIn(library.code, now)).toEqual({ accepted: true })
  })

  it('clock moves backwards: codes already used stay refused', async () => {
    const site = new Site(RFC)
    await site.signIn(await code(RFC, now + 60), now + 60)
    expect((await site.signIn('081804', now)).accepted).toBe(false)
  })

  it('not exactly six digits: refused before any calculation', async () => {
    const site = new Site(RFC)
    for (const bad of ['', '81804', '0818040', '08180a', ' 081804', '081804\n', '０８１８０４']) {
      expect(await site.signIn(bad, now)).toEqual({ accepted: false, why: 'not six digits' })
    }
  })
})

describe('the fake page', () => {
  it('fake page holds only the code', async () => {
    const page = new FakePage()
    await page.type('081804', new Site(RFC), 1111111109)
    expect(Object.entries(page)).toEqual([['code', '081804']])
    expect(JSON.stringify(page)).toBe('{"code":"081804"}')
  })

  it('negative claim: the real site accepts a good code from a fake page', async () => {
    const phone = await new Phone(RFC).codeAt(1111111109)
    const site = new Site(RFC)
    expect(await new FakePage().type(phone.code, site, 1111111109)).toEqual({ accepted: true })
    // And the person it belongs to is now the one who gets refused.
    expect((await site.signIn(phone.code, 1111111109)).accepted).toBe(false)
  })
})

describe('starting up', () => {
  it('makes a different 20-byte secret each time', () => {
    const secrets = Array.from({ length: 50 }, () => Buffer.from(newSecret()).toString('hex'))
    expect(new Set(secrets).size).toBe(50)
    for (const secret of secrets) expect(secret).toHaveLength(40)
  })

  it('codesWork is true here, and false with no WebCrypto', async () => {
    expect(await codesWork()).toBe(true)
    const real = Object.getOwnPropertyDescriptor(crypto, 'subtle') ?? Object.getOwnPropertyDescriptor(Object.getPrototypeOf(crypto), 'subtle')!
    Object.defineProperty(crypto, 'subtle', { configurable: true, value: undefined })
    try {
      expect(await codesWork()).toBe(false)
    } finally {
      Object.defineProperty(crypto, 'subtle', { ...real, configurable: true })
    }
  })
})
