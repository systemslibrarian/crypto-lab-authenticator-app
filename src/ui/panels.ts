import type { Secret, Working } from '../codes/totp.js'
import { claim, el } from './dom.js'

/** A 5 by 5 mirrored pattern worked out from a secret, so "the same secret" can be seen without showing any of it. */
export async function patternOf(secret: Secret): Promise<boolean[]> {
  const bits = new Uint8Array(await crypto.subtle.digest('SHA-256', secret))
  return Array.from({ length: 25 }, (_, index) => {
    const column = index % 5
    return bits[Math.floor(index / 5) * 3 + Math.min(column, 4 - column)]! % 2 === 1
  })
}

export function pattern(cells: readonly boolean[], label: string): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('viewBox', '0 0 5 5')
  svg.setAttribute('class', 'pattern')
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', label)
  cells.forEach((on, index) => {
    if (!on) return
    const cell = document.createElementNS(NS, 'rect')
    for (const [name, value] of Object.entries({ x: index % 5, y: Math.floor(index / 5), width: 1.02, height: 1.02 })) cell.setAttribute(name, String(value))
    svg.append(cell)
  })
  return svg
}

export const timeOfDay = (seconds: number): string =>
  new Date(seconds * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' })

export interface Screens {
  node: HTMLElement
  setPatterns: (phone: readonly boolean[], site: readonly boolean[]) => void
  setClock: (now: number) => void
  setCodes: (phone: Working | null, site: Working | null) => void
}

/** The phone and the bank side by side, with one clock between them. Each side is filled in from its own object. */
export function screens(id: string): Screens {
  const slot = (): HTMLElement => el('div', { class: 'secret-slot' }, [el('p', { class: 'quiet' }, ['Nothing saved yet'])])
  const digits = (): HTMLElement => el('p', { class: 'code' }, ['– – – – – –'])
  const [phoneSecret, siteSecret, phoneCode, siteCode] = [slot(), slot(), digits(), digits()]
  const clock = el('p', { class: 'clock-time', id: `${id}-clock` })
  const card = (kind: string, name: string, about: string, secret: HTMLElement, code: HTMLElement): HTMLElement =>
    el('div', { class: `device ${kind}` }, [el('h3', {}, [name]), el('p', { class: 'about' }, [about]), code, secret])
  return {
    node: el('div', { class: 'screens' }, [
      card('device-phone', 'Your phone', 'Its authenticator app shows the six digits.', phoneSecret, phoneCode),
      el('div', { class: 'clock' }, [el('p', { class: 'about' }, ['The time']), clock]),
      card('device-site', 'Pretend Bank', 'The website. It works out what to expect.', siteSecret, siteCode),
    ]),
    setPatterns: (phone, site) => {
      const saved = (cells: readonly boolean[], label: string): Node[] => [pattern(cells, label), el('p', { class: 'quiet' }, ['The saved secret, drawn as a pattern'])]
      phoneSecret.replaceChildren(...saved(phone, 'Pattern for the secret on your phone'))
      siteSecret.replaceChildren(...saved(site, 'Pattern for the secret at Pretend Bank'))
    },
    setClock: (now) => {
      clock.textContent = timeOfDay(now)
    },
    setCodes: (phone, site) => {
      const show = (node: HTMLElement, side: string, made: Working | null): void => {
        node.replaceChildren(made ? claim(`${id}-${side}-code`, made.code, made.code) : '– – – – – –')
      }
      show(phoneCode, 'phone', phone)
      show(siteCode, 'site', site)
    },
  }
}
