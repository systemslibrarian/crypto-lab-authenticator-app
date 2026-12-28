import { expect, type Page } from '@playwright/test'

/**
 * What the shared gate needs to know about THIS lab: how to walk it, where it reports a run, and the beginner rules
 * from brief.md. Everything expected here is typed in from the brief; nothing is read from the running page.
 */

/** Where this page reports on a run. Numbers rendered here must sit in a data-claim or a data-verdict. */
export const RESULT_REGION_SELECTOR = '.result, .card-outcome, .code, #s4-holds'

/** A state with a run on screen, used to prove an unmarked number is caught. */
export const MEASURED_STEP = {
  region: '#s1-result',
  reach: async (page: Page): Promise<void> => {
    await setUp(page)
    await page.locator('#s1-show').click()
    await expect(page.locator('[data-verdict="s1-match"]')).toHaveCount(1)
  },
}

export async function assertArrival(page: Page): Promise<void> {
  await expect(page.locator('#app')).toHaveAttribute('data-ready', 'yes')
  await expect(page.locator('#s1-setup')).toBeEnabled()
  for (const id of ['#s1-show', '#s2-move', '#s3-old', '#s3-other', '#s3-twice', '#s4-type']) await expect(page.locator(id)).toBeDisabled()
  await expect(page.locator('[data-verdict]')).toHaveCount(0)
  await expect(page.locator('.needs-setup:visible')).toHaveCount(3)
  await expect(page.locator('input, textarea, select, [contenteditable]')).toHaveCount(0)
}

export async function setUp(page: Page): Promise<void> {
  await page.locator('#s1-setup').click()
  await expect(page.locator('#s1-show')).toBeEnabled()
  await expect(page.locator('#s1-result')).toContainText('shared secret')
  await expect(page.locator('[data-claim="s2-phone-code"]')).toHaveCount(1)
}

/** Reloads the page with a fixed clock and fixed secrets, so the codes on it can be worked out in advance. */
export async function withKnownSecrets(page: Page, seconds: number, secrets: readonly string[]): Promise<void> {
  await page.addInitScript(
    ([at, texts]) => {
      Date.now = () => at * 1000
      const real = crypto.getRandomValues.bind(crypto)
      let call = 0
      Object.defineProperty(crypto, 'getRandomValues', {
        configurable: true,
        value: (into: Uint8Array<ArrayBuffer>) => {
          // The first draw is the page's own start-up check.
          const text = texts[call - 1]
          call += 1
          if (text === undefined) return real(into)
          into.set(new TextEncoder().encode(text))
          return into
        },
      })
    },
    [seconds, secrets] as const,
  )
  await page.reload()
  await expect(page.locator('#app')).toHaveAttribute('data-ready', 'yes')
}

/**
 * The walk. Controls and what each owes it: set-up (first press and a second one, which clears every standing result),
 * show, three clock moves, all three cheats, both guesses, the fake page's button, every quiz option, and the working
 * disclosure shut and open.
 */
export async function driveEveryState(page: Page, visit: (state: string) => Promise<void>): Promise<void> {
  await expect(page.locator('#app')).toHaveAttribute('data-ready', 'yes')
  await visit('arrival')
  await setUp(page)
  await visit('set up')
  await page.locator('#s1-show').click()
  await expect(page.locator('#s1-after')).toBeVisible()
  await visit('codes shown')

  await page.locator('#s2-move').click()
  await expect(page.locator('[data-verdict="s2-still-good"]')).toHaveCount(1)
  await visit('30 seconds on')
  await page.locator('#s2-move').click()
  await expect(page.locator('[data-verdict="s2-expired"]')).toHaveCount(1)
  await visit('60 seconds on')

  for (const cheat of ['old', 'other', 'twice']) {
    await page.locator(`#s3-${cheat}`).click()
    await expect(page.locator(`[data-verdict="s3-${cheat}-answer"]`)).toHaveCount(1)
  }
  await visit('every cheat tried')

  for (const option of [0, 1]) await page.locator(`#s4-guess-${option}`).click()
  await page.locator('#s4-type').click()
  await expect(page.locator('[data-verdict="s4-fooled"]')).toHaveCount(1)
  await visit('the fake page used')

  for (let question = 1; question <= 3; question += 1) {
    const count = await page.locator('.quiz-item').nth(question - 1).locator('button').count()
    for (let option = 0; option < count; option += 1) await page.locator(`#quiz-${question}-${option}`).click()
  }
  await visit('quiz answered')

  await page.locator('#working summary').click()
  await expect(page.locator('#working .full-hex')).toHaveCount(4)
  await visit('working open')
  await page.locator('#working summary').click()
  await setUp(page)
  await expect(page.locator('[data-verdict]')).toHaveCount(0)
  await visit('set up again, old results gone')
}

export const BEGINNER = {
  steps: ['Two screens, one code', 'It expires', 'Try to cheat', 'The trick that works'],
  firstStep: ['#s1-setup', '#s1-show'],
  firstStepDone: '#s1-after',
  terms: [
    { term: /fake page/i, explainedBy: /fake page: a copy of the bank’s site, run by somebody else/, sample: 'It was a fake page', explanation: 'That is a fake page: a copy of the bank’s site, run by somebody else' },
    { term: /\bcode\b/i, explainedBy: /a code: the six digits on your phone/, sample: '', explanation: '' },
    { term: /authenticator app/i, explainedBy: /authenticator app shows the six digits/, sample: '', explanation: '' },
    { term: /shared secret/i, explainedBy: /same random value, the shared secret/, sample: '', explanation: '' },
  ],
  banned: ['TOTP', 'HOTP', 'HMAC', 'SHA-1', 'hash', 'counter', 'token', 'second factor', '2FA', 'MFA', 'relay', 'phishing', 'verifier', 'epoch'],
  reports: [
    ['#s1-result', '#s1-setup', '#s1-show'],
    ['#s2-result', '#s2-move'],
    ['#s3-result', '#s3-old', '#s3-other', '#s3-twice'],
    ['#s4-result', '#s4-type'],
  ],
  answers: ['Yes', 'Sign in as you, right now', 'Each site has its own secret'],
}
