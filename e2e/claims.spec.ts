import { createHmac } from 'node:crypto'

import { expect, test, type Page } from '@playwright/test'

import { expectVerdict } from './expect-verdict.js'
import { assertThisLab } from './identity.js'
import { driveEveryState, setUp, withKnownSecrets } from './lab.js'

/** Does this page tell the truth? Values are compared with each other or worked out again here, by another route. */

test.beforeEach(async ({ page }) => {
  await assertThisLab(page)
  await expect(page.locator('#app')).toHaveAttribute('data-ready', 'yes')
})

const shown = (page: Page, id: string): Promise<string> => page.locator(`[data-claim="${id}"]`).innerText()

test('the working leads to the code on the phone, by Node’s own arithmetic', async ({ page }) => {
  await withKnownSecrets(page, 1234567890, ['12345678901234567890'])
  await setUp(page)
  await page.locator('#s1-show').click()
  await page.locator('#working summary').click()
  const rows = page.locator('#working .full-hex')
  await expect(rows).toHaveCount(4)
  const [step, mac, number, code] = await rows.allInnerTexts()
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(1234567890 / 30)))
  const expected = createHmac('sha1', '12345678901234567890').update(counter).digest()
  expect(step).toBe(String(Math.floor(1234567890 / 30)))
  expect(mac).toBe(expected.toString('hex'))
  const chosen = expected.subarray(expected[19]! & 15, (expected[19]! & 15) + 4)
  await expect(page.locator('#working mark')).toHaveText(chosen.toString('hex'))
  expect(Number(number)).toBe(chosen.readUInt32BE() & 0x7fffffff)
  expect(code).toBe('005924')
  expect(await shown(page, 's1-phone-code')).toBe('005924')
})

test('the two patterns match each other, and change with a new secret', async ({ page }) => {
  await setUp(page)
  const drawings = (): Promise<string[]> => page.locator('#step-1 .pattern').evaluateAll((nodes) => nodes.map((node) => node.innerHTML))
  const first = await drawings()
  expect(first).toHaveLength(2)
  expect(first[0]).toBe(first[1])
  expect(first[0]).not.toBe('')
  await setUp(page)
  await expect(async () => expect((await drawings())[0]).not.toBe(first[0])).toPass()
})

test('the clock stands still until the reader moves it, and then moves 30 seconds', async ({ page }) => {
  await setUp(page)
  const read = async (): Promise<number> => Date.parse(`1 Jan 2020 ${await page.locator('#s2-clock').innerText()}`) / 1000
  const before = await read()
  await page.waitForTimeout(1_200)
  expect(await read()).toBe(before)
  await page.locator('#s2-move').click()
  await expect(async () => expect(((await read()) - before + 43_200) % 43_200).toBe(30)).toPass()
})

/** The negative claim: the six digits mean only I can get in. */
test('negative claim: a good code from the fake page signs in the wrong person, painted as an alarm', async ({ page }) => {
  await setUp(page)
  for (const cheat of ['old', 'other', 'twice']) await page.locator(`#s3-${cheat}`).click()
  // Every protection is working at the time.
  await expect(page.locator('#s3-after')).toHaveText('So far, so good. Every trick failed.')
  await page.locator('#s4-type').click()
  await expectVerdict(page, 's4-fooled', { contains: ['passed your code straight to the real bank', 'the wrong person is signed in'], result: 'alarm' })
  expect(await shown(page, 's4-held')).toBe(await shown(page, 's2-phone-code'))
  await expect(page.locator('#s4-holds')).toContainText('It never had your secret.')
  await expect(page.locator('.fake-label')).toHaveText('Fake page, run by somebody else')
})

test('the conclusion of Step 3 waits for all three cheats', async ({ page }) => {
  await setUp(page)
  await page.locator('#s3-old').click()
  await page.locator('#s3-twice').click()
  await expect(page.locator('[data-verdict="s3-twice-answer"]')).toHaveCount(1)
  await expect(page.locator('#s3-after')).toBeHidden()
  await page.locator('#s3-other').click()
  await expect(page.locator('#s3-after')).toBeVisible()
})

test('fail closed: with no WebCrypto the buttons are off and the page says so', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(crypto, 'subtle', { value: undefined }))
  await page.reload()
  await expect(page.locator('#trouble')).toContainText('the buttons are switched off')
  for (const id of ['#s1-setup', '#s1-show', '#s2-move', '#s3-old', '#s4-type']) await expect(page.locator(id)).toBeDisabled()
})

test('nothing can be typed, nothing is sent after the page loads, and only the theme is stored', async ({ page }) => {
  await page.waitForLoadState('networkidle')
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  await driveEveryState(page, async () => {
    await expect(page.locator('input, textarea, select, [contenteditable]')).toHaveCount(0)
  })
  expect(requests).toEqual([])
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['theme'])
})
