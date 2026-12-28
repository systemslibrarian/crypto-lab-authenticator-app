import { expect, test } from '@playwright/test'

import { expectClaim, expectVerdict } from './expect-verdict.js'
import { assertThisLab } from './identity.js'
import { setUp, withKnownSecrets } from './lab.js'

/**
 * One test for each group of outcomes, asserting what the page SAYS and the state it paints together. The bank's secret
 * and the time are RFC 6238 Appendix B's, so 081804 and 050471 are the last six digits of values printed there. The
 * other codes were worked out in Python. The titles are named in e2e/verdict-mutations.json.
 */
test.beforeEach(async ({ page }) => {
  await assertThisLab(page)
  await withKnownSecrets(page, 1111111109, ['12345678901234567890', 'ABCDEFGHIJKLMNOPQRST'])
  await setUp(page)
})

test('step 1: both screens show 081804, the published code for this secret and time', async ({ page }) => {
  await page.locator('#s1-show').click()
  await expectVerdict(page, 's1-match', { contains: 'Both screens show 081804.', result: 'good' })
  await expectClaim(page, 's1-phone-code', { text: '081804', value: '081804' })
  await expectClaim(page, 's1-site-code', { text: '081804', value: '081804' })
})

test('step 2: 30 seconds on there is a new code and the first still works', async ({ page }) => {
  await page.locator('#s2-move').click()
  await expectVerdict(page, 's2-still-good', { contains: ['the bank still takes your first one, 081804'], result: 'plain' })
  await expectClaim(page, 's2-phone-code', { text: '050471', value: '050471' })
  await expectClaim(page, 's2-site-code', { text: '050471', value: '050471' })
})

test('step 2: 60 seconds on the first code is refused', async ({ page }) => {
  await page.locator('#s2-move').click()
  await expect(page.locator('#s2-result')).not.toBeEmpty()
  await page.locator('#s2-move').click()
  await expectVerdict(page, 's2-expired', { contains: 'Your first code, 081804, is refused now. It is too old.', result: 'good' })
})

test('step 3: the old code and the other site’s code are refused', async ({ page }) => {
  await page.locator('#s3-old').click()
  await expectVerdict(page, 's3-old-answer', { contains: 'Refused. 734088 is too old.', result: 'good' })
  await page.locator('#s3-other').click()
  await expectVerdict(page, 's3-other-answer', { contains: 'Refused. 864983 comes from a different secret.', result: 'good' })
})

test('step 3: one code works once', async ({ page }) => {
  await page.locator('#s3-twice').click()
  await expectVerdict(page, 's3-twice-answer', { contains: '081804 worked for you and was refused the second time.', result: 'good' })
})

test('step 4: the real bank accepts the code from the fake page', async ({ page }) => {
  await page.locator('#s4-type').click()
  await expectVerdict(page, 's4-fooled', { contains: ['The bank accepted it, and the wrong person is signed in.'], result: 'alarm' })
  await expectClaim(page, 's4-held', { text: '081804', value: '081804' })
})
