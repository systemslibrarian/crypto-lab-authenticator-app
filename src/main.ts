import './styles.css'

import { FakePage, Phone, Site, type Answer } from './codes/people.js'
import { codesWork, newSecret, STEP_SECONDS, type Secret, type Working } from './codes/totp.js'
import { predict, quiz } from './ui/choices.js'
import { button, claim, el, resultRegion, verdict } from './ui/dom.js'
import { patternOf, screens } from './ui/panels.js'
import { exhibitStrip, hero, labLink, limits, mountExhibitStrip, step, working, workingRow, type StepMeta } from './ui/page.js'

/**
 * Your Authenticator App: two screens that agree without talking, a code that expires, three cheats that fail and one
 * that works.
 *
 * The one idea is that a good code is strong evidence somebody used the secret recently (codes stay valid for a step or two,
 * and a six-digit match can be a fluke). It says nothing about who is asking for it.
 * Every try on this page goes through the same Site.signIn, including the fake page's.
 */
const STEPS: readonly StepMeta[] = [
  { id: 'step-1', title: 'Two screens, one code' },
  { id: 'step-2', title: 'It expires' },
  { id: 'step-3', title: 'Try to cheat' },
  { id: 'step-4', title: 'The trick that works' },
]

/** The page's clock. It starts at the real time and moves only when the reader moves it. */
const start = Math.floor(Date.now() / 1000)

interface Setup {
  secret: Secret
  librarySecret: Secret
  phone: Phone
  /** The library's entry on the same phone. */
  libraryPhone: Phone
}
let setup: Setup | null = null
let now = start

const strong = (text: string): HTMLElement => el('strong', {}, [text])
const say = (region: HTMLElement, text: string): void => region.replaceChildren(el('p', { class: 'says' }, [text]))
/** The bank as it is before anybody has signed in today, so one try on this page never spoils the next. */
const freshBank = (made: Setup): Site => new Site(made.secret)

/** Buttons and notes in Steps 2 to 4, which need Step 1's setup first. */
const later: HTMLButtonElement[] = []
const notes: HTMLElement[] = []
const resets: (() => void)[] = []

function needsSetup(): HTMLElement {
  const note = el('p', { class: 'needs-setup' }, ['First press ', strong('Set it up'), ' in ', el('a', { href: '#step-1' }, ['Step 1']), '.'])
  notes.push(note)
  return note
}

const setUp = button('s1-setup', 'Set it up', true)

function stepOne(): HTMLElement {
  const show = button('s1-show', 'Show the code')
  show.disabled = true
  const view = screens('s1')
  view.setClock(start)
  const says = resultRegion('s1-result')
  const after = el('p', { class: 'after', id: 's1-after' }, [
    'Nothing was sent just now. ',
    strong('Each side worked it out alone, from the same secret and the same time.'),
    ' That is why it works with no signal.',
  ])
  after.hidden = true

  setUp.addEventListener('click', () => {
    void (async () => {
      const secret = newSecret()
      const librarySecret = newSecret()
      setup = { secret, librarySecret, phone: new Phone(secret), libraryPhone: new Phone(librarySecret) }
      now = start
      view.setCodes(null, null)
      const [onPhone, onSite] = await Promise.all([patternOf(secret), patternOf(secret.slice())])
      view.setPatterns(onPhone, onSite)
      after.hidden = true
      show.disabled = false
      setUp.textContent = 'Set it up again'
      setUp.classList.remove('button-primary')
      show.classList.add('button-primary')
      for (const node of later) node.disabled = false
      for (const node of notes) node.hidden = true
      for (const reset of resets) reset()
      say(says, 'Your phone and the bank have both saved the same random value, the shared secret.')
    })()
  })
  show.addEventListener('click', () => {
    void (async () => {
      if (!setup) return
      const [phone, site] = await Promise.all([setup.phone.codeAt(start), freshBank(setup).codeAt(start)])
      view.setCodes(phone, site)
      says.replaceChildren(
        phone.code === site.code
          ? verdict('s1-match', 'good', 'tick', [`Both screens show ${phone.code}.`])
          : verdict('s1-match', 'alarm', 'alert', ['The two screens disagree. That is a bug in this page.']),
      )
      after.hidden = false
    })()
  })
  return step(
    STEPS[0]!,
    1,
    'A site asks for a code: the six digits on your phone. Your phone may have no signal, so how does the site know what they are? And do they prove it’s you?',
    [el('div', { class: 'controls' }, [setUp, show]), says, view.node, after],
  )
}

function stepTwo(): HTMLElement {
  const move = button('s2-move', `Move the clock ${STEP_SECONDS} seconds`, true)
  later.push(move)
  const view = screens('s2')
  view.setClock(start)
  const says = resultRegion('s2-result')
  const after = el('p', { class: 'after', id: 's2-after' }, ['A code somebody copied down is ', strong('soon useless'), '.'])
  after.hidden = true
  let moves = 0

  const draw = async (): Promise<void> => {
    if (!setup) return
    const at = now
    const [phone, site] = await Promise.all([setup.phone.codeAt(at), freshBank(setup).codeAt(at)])
    view.setClock(at)
    view.setCodes(phone, site)
  }
  resets.push(() => {
    moves = 0
    after.hidden = true
    says.replaceChildren()
    void Promise.all([patternOf(setup!.secret), draw()]).then(([cells]) => view.setPatterns(cells, cells))
  })
  move.addEventListener('click', () => {
    void (async () => {
      if (!setup) return
      moves += 1
      now += STEP_SECONDS
      const tries = moves
      const first = (await setup.phone.codeAt(start)).code
      const answer = await freshBank(setup).signIn(first, now)
      await draw()
      if (tries !== moves) return
      says.replaceChildren(
        answer.accepted
          ? verdict('s2-still-good', 'plain', 'note', [`There is a new code, but the bank still takes your first one, ${first}. It allows for slow typing.`])
          : verdict('s2-expired', 'good', 'stop', [`Your first code, ${first}, is refused now. It is too old.`]),
      )
      if (!answer.accepted) after.hidden = false
    })()
  })
  return step(
    STEPS[1]!,
    2,
    'The code changes every 30 seconds. People type slowly, so the bank also takes the code just before the current one. Move the clock twice and watch your first code.',
    [needsSetup(), el('div', { class: 'controls' }, [move]), says, view.node, after],
  )
}

const byChance = 'Accepted, by pure chance: this code happens to match one the bank takes right now. That is roughly a one in 500,000 fluke, so try again after moving the clock in Step 2.'

function stepThree(): HTMLElement {
  const says = resultRegion('s3-result')
  const after = el('p', { class: 'after', id: 's3-after' }, [strong('So far, so good. Every trick failed.')])
  after.hidden = true
  const failed = new Set<string>()
  const slots: HTMLElement[] = []

  const cheat = (id: string, name: string, about: string, attempt: (made: Setup) => Promise<{ stopped: boolean; text: string; spoken: string }>): HTMLElement => {
    const go = button(id, 'Try it', false, `Try it: ${name}`)
    later.push(go)
    const slot = el('div', { class: 'card-outcome' })
    slots.push(slot)
    go.addEventListener('click', () => {
      void (async () => {
        if (!setup) return
        const { stopped, text, spoken } = await attempt(setup)
        slot.replaceChildren(verdict(`${id}-answer`, stopped ? 'good' : 'alarm', stopped ? 'stop' : 'alert', [text]))
        if (stopped) failed.add(id)
        else failed.delete(id)
        after.hidden = failed.size < 3
        say(says, spoken)
      })()
    })
    return el('li', { class: 'card' }, [el('h3', {}, [name]), el('p', { class: 'about' }, [about]), go, slot])
  }
  resets.push(() => {
    failed.clear()
    after.hidden = true
    says.replaceChildren()
    for (const slot of slots) slot.replaceChildren()
  })

  const cards = el('ul', { class: 'cards', role: 'list' }, [
    cheat('s3-old', 'Use an old code', 'The one your phone showed two minutes ago.', async ({ secret, phone }) => {
      const old = (await phone.codeAt(now - 120)).code
      const answer = await new Site(secret).signIn(old, now)
      return answer.accepted
        ? { stopped: false, text: byChance, spoken: 'The bank took it, by a fluke.' }
        : { stopped: true, text: `Refused. ${old} is too old.`, spoken: 'The bank refused the old code.' }
    }),
    cheat('s3-other', 'Use another site’s code', 'Your phone also makes codes for Pretend Library.', async ({ secret, libraryPhone }) => {
      const other = (await libraryPhone.codeAt(now)).code
      const answer = await new Site(secret).signIn(other, now)
      return answer.accepted
        ? { stopped: false, text: byChance, spoken: 'The bank took it, by a fluke.' }
        : { stopped: true, text: `Refused. ${other} comes from a different secret.`, spoken: 'The bank refused the library’s code.' }
    }),
    cheat('s3-twice', 'Use one code twice', 'You sign in, then somebody who saw your code tries it too.', async ({ secret, phone }) => {
      const code = (await phone.codeAt(now)).code
      const bank = new Site(secret)
      const answers: Answer[] = [await bank.signIn(code, now), await bank.signIn(code, now)]
      const stopped = answers[0]!.accepted && !answers[1]!.accepted
      return {
        stopped,
        text: stopped ? `${code} worked for you and was refused the second time. The bank takes each code once.` : `The bank answered ${answers.map((answer) => (answer.accepted ? 'yes' : 'no')).join(', then ')}. That is a bug in this page.`,
        spoken: stopped ? 'The bank refused the second use.' : 'The bank gave the wrong answers.',
      }
    }),
  ])
  return step(STEPS[2]!, 3, 'Suppose somebody knows your password and wants the code too. Here are three things they could try. The bank really checks each one.', [needsSetup(), says, cards, after])
}

function stepFour(): HTMLElement {
  const type = button('s4-type', 'Type my code here')
  later.push(type)
  const says = resultRegion('s4-result')
  const holds = el('p', { class: 'holds', id: 's4-holds' })
  const after = el('div', { class: 'after', id: 's4-after' }, [
    el('p', {}, ['The bank did nothing wrong. The code was right. ', strong('It can’t tell who typed it.')]),
    el('p', {}, ['Codes still stop somebody who has only your password, so keep using them. Before you type one, open the site yourself. Don’t get there from a link.']),
    el('p', {}, ['A passkey checks which site is asking, so this trick doesn’t work on it. ', labLink('webauthn', 'WebAuthn'), ' shows how, in a harder lab.']),
  ])
  after.hidden = true
  resets.push(() => {
    after.hidden = true
    says.replaceChildren()
    holds.replaceChildren()
  })
  type.addEventListener('click', () => {
    void (async () => {
      if (!setup) return
      const code = (await setup.phone.codeAt(now)).code
      const fake = new FakePage()
      const answer = await fake.type(code, freshBank(setup), now)
      const held = Object.values(fake).join(', ')
      holds.replaceChildren('The code it got: ', claim('s4-held', held, held), '. It never had your secret.')
      says.replaceChildren(
        answer.accepted
          ? verdict('s4-fooled', 'alarm', 'alert', ['The fake page passed your code straight to the real bank. ', strong('The bank accepted it, and the wrong person is signed in.')])
          : verdict('s4-fooled', 'plain', 'note', ['The real bank refused the code this time.']),
      )
      after.hidden = false
    })()
  })
  return step(
    STEPS[3]!,
    4,
    'You follow a link and land on a fake page: a copy of the bank’s site, run by somebody else. It asks for your password and then your code, just like the real one.',
    [
      needsSetup(),
      predict('s4-guess', 'You type in a good code. Who gets in?', ['Nobody', 'Whoever runs the fake page']),
      el('div', { class: 'fake' }, [
        el('p', { class: 'fake-label' }, ['Fake page, run by somebody else']),
        el('div', { class: 'fake-body' }, [el('h3', {}, ['Pretend Bank']), el('p', { class: 'about' }, ['Your password is in. Now enter your six-digit code.']), type]),
      ]),
      says,
      holds,
      after,
    ],
  )
}

function showTheWorking(): HTMLElement {
  const values = el('div', { id: 'working-values' })
  const node = working([
    el('p', {}, ['These are time-based one-time passwords: TOTP (RFC 6238), built on HOTP (RFC 4226). The secret is 20 random bytes. The number of whole 30-second steps since the start of 1970 goes through HMAC-SHA-1 with the secret. The last four bits of the result choose four bytes, those become a number, and its last six digits are the code. The standard also allows other hash functions, longer codes and other step lengths.']),
    values,
    el('p', {}, ['In Steps 2 to 4 every try starts with a bank that has seen no sign-ins yet, so one try can’t spoil the next. Real sites keep that record for good.']),
    el('p', {}, ['Step 4 is simplified. The real tools stay between you and the site the whole time and keep the signed-in session as well as the code, so you may carry on and notice nothing. A passkey resists this because the browser will use it only for the site it was made for (W3C Web Authentication, section 5).']),
  ])
  const mark = (made: Working): HTMLElement => {
    const hex = Array.from(made.mac, (byte) => byte.toString(16).padStart(2, '0'))
    return el('span', {}, [hex.slice(0, made.offset).join(''), el('mark', {}, [hex.slice(made.offset, made.offset + 4).join('')]), hex.slice(made.offset + 4).join('')])
  }
  const refresh = async (): Promise<void> => {
    if (!node.open) return
    if (!setup) {
      values.replaceChildren(workingRow('Your code', 'not set up yet'))
      return
    }
    const made = await setup.phone.codeAt(now)
    values.replaceChildren(
      workingRow('30-second steps since 1970', String(made.step)),
      workingRow('HMAC-SHA-1 result, chosen bytes marked', mark(made)),
      workingRow('Those bytes as a number', String(made.number)),
      workingRow('Its last six digits', made.code),
    )
  }
  node.addEventListener('toggle', () => void refresh())
  return node
}

const app = document.querySelector<HTMLElement>('#app')
if (!app) throw new Error('#app is missing from index.html')

const trouble = el('div', { id: 'trouble', role: 'status', 'aria-live': 'polite' })
app.append(
  hero(
    'Your Authenticator App',
    'Time-based codes · TOTP · RFC 6238',
    'See where the six digits come from, try to cheat them, then watch the one trick that gets through.',
    'A sign-in code stops somebody who has only your password. It can’t stop you handing the code to the wrong website.',
  ),
  exhibitStrip(STEPS),
  trouble,
  stepOne(),
  stepTwo(),
  stepThree(),
  stepFour(),
  quiz([
    {
      ask: 'Your phone is in airplane mode. Does the app still make good codes?',
      options: ['Yes', 'No'],
      answer: 0,
      because: 'It needs only the saved secret and the time. In Step 1 nothing was sent.',
    },
    {
      ask: 'A caller “from your bank” asks you to read out your code. What could they do with it?',
      options: ['Nothing, codes expire', 'Sign in as you, right now', 'Learn your secret'],
      answer: 1,
      because: 'That is Step 4 by phone. A good code works for whoever uses it first.',
    },
    {
      ask: 'Why did the Pretend Library code fail at Pretend Bank?',
      options: ['It was too old', 'Each site has its own secret', 'It had been used'],
      answer: 1,
      because: 'Your phone keeps a different secret for each site, so the codes are different too.',
    },
  ]),
  limits([
    ['A code doesn’t prove the page in front of you is real. A fake page can look and work exactly like it.'],
    ['Anybody who copies the secret, from your phone or from the site, can make your codes. Harmful software on a phone could do this.'],
    ['Your phone and the site need clocks that nearly agree. ', labLink('time-trust', 'Time Trust'), ' shows what happens when they don’t, in a harder lab.'],
    ['These are invented sites with a secret made in your browser. Never give a real code or setup key to a page like this. There is nowhere here to type one.'],
  ]),
  showTheWorking(),
)
for (const node of later) node.disabled = true
mountExhibitStrip(app)

if (!(await codesWork())) {
  setUp.disabled = true
  trouble.append(verdict('codes-check', 'alarm', 'alert', ['This browser can’t work out the codes this lesson needs, so the buttons are switched off. Try an up-to-date browser.']))
}
app.dataset['ready'] = 'yes'
