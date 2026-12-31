# Your Authenticator App

**Time-based codes · TOTP · RFC 6238.** A phone and a website work out the same six digits, three cheats fail, and one works.

**Live demo:** https://systemslibrarian.github.io/crypto-lab-authenticator-app/

---

## What It Is

A beginner lab about the six-digit codes many sites ask for. It has one idea: a good code usually means somebody used your
phone's secret recently. **It cannot tell who you are giving it to.** It needs no background and no maths.

The codes are real. They are TOTP (RFC 6238) built on HOTP (RFC 4226), with HMAC-SHA-1 from the browser and a random 20-byte
secret. The phone, the bank, the library and the fake page are separate objects. The fake page holds only what you give it, and
it signs in through the same function as everybody else.

The security model covers the code alone. It assumes the password is already known. It has no accounts, no sessions and no
limit on tries, which a real site must have. **This is not production code**, and the sites in it are invented.

## Exhibits

1. **Two screens, one code.** Set up a shared secret, then see both sides reach the same six digits with nothing sent.
2. **It expires.** Move the clock. The bank still takes the code just before the current one, and refuses anything older.
3. **Try to cheat.** An old code, another site's code, and the same code twice. The bank refuses them all.
4. **The trick that works.** A fake page passes a good code on, the bank accepts it, and the wrong person is signed in.

Three questions, the limits, and a closed "Show the working" with the real calculation follow.

## When to Use It

- **Use it to explain why the app works with no signal**, because Step 1 shows two separate calculations agreeing.
- **Use it to explain fake sign-in pages**, because Step 4 succeeds with every check passing.
- **Use it before a lab on passkeys**, because it shows the problem that passkeys solve.
- **Do NOT use it with a real account, or as a template for one**, because it is a demo and does not provide hardened
  operational controls.

## Live Demo

https://systemslibrarian.github.io/crypto-lab-authenticator-app/

Set it up, move the clock, try the three cheats, then type a code into the fake page. Everything runs in your browser. No secret,
code, sign-in state, prediction or quiz answer is sent anywhere or stored; the page writes only a fixed dark-theme value to
local storage. There is nowhere to type a real code or setup key.

## What Can Go Wrong

- **Giving a good code to the wrong page or person.** This is Step 4, and the code itself cannot prevent it.
- **Somebody copies the secret.** Whoever has it, from the phone or from the site, can make every future code.
- **A site that forgets which codes were used.** RFC 6238 section 5.2 says a second use must be refused. The lab also refuses
  two sign-ins that arrive at the same moment.
- **Dropped leading zeros.** 081804 is a six-digit code. A test with published values fails if the zero goes missing.
- **Clocks that disagree.** The site allows one step for delay, and refuses good codes once the clocks are too far apart.

## Real-World Usage

Many large websites accept codes from authenticator apps, and the calculation is the same open standard whichever app you use.
Codes still stop somebody who has only your password. NIST SP 800-63B-4 says they do not resist phishing; passkeys (WebAuthn) do.

## How to Run Locally

```bash
npm install
npm run dev
```

```bash
npm run build        # checks the reading list, type-checks, builds
npm run preview      # serves dist/ on port 4761
```

## Build & Verify

```bash
npm test                 # 14 unit tests
npx playwright install chromium
npm run test:a11y        # 30 browser tests, on port 4761
npm run test:mutation    # breaks the code on purpose and checks that the named tests notice
```

The unit tests check all ten codes in RFC 4226 Appendix D and all six SHA-1 values in RFC 6238 Appendix B. The page checks one
published value again in the visitor's browser and switches the buttons off if it does not match.


- **Accessibility:** axe (WCAG 2.1 A and AA), text contrast, control names and control edges, in every state the page can
  reach, at 1280, 390 and 320 pixels wide.
- **Beginner rules:** `e2e/beginner.spec.ts` tests that the first step needs only two button presses and no typing, that every
  special word is explained before it is used, that instructions stay short, and that no notation shows until the working is
  opened.
- **Mutations:** 8 breaks of the code judged by the unit tests, and 5 judged in the browser, covering 12 outcomes shown on
  the page. `mutations/EVIDENCE.md` is written by the run itself.

The deploy job runs only after every one of these except the mutation run has passed.

## Further Reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Where the code comes from (Steps 1 and 2).** D. M’Raihi, M. Bellare, F. Hoornaert, D. Naccache, O. Ranen. HOTP: An HMAC-Based One-Time Password Algorithm. RFC 4226, RFC Editor, 2005. [doi:10.17487/RFC4226](https://doi.org/10.17487/RFC4226). Section 5.3 turns a shared secret and a counter into six digits. Appendix D lists ten codes that this lab is tested against.
- **Adding the clock (Steps 1 to 3).** D. M’Raihi, S. Machani, M. Pei, J. Rydell. TOTP: Time-Based One-Time Password Algorithm. RFC 6238, RFC Editor, 2011. [doi:10.17487/RFC6238](https://doi.org/10.17487/RFC6238). Uses the current half-minute as the counter. Section 5.2 is why a site may take the code just before the current one, and why it must not take the same code twice.
- **What “safe from phishing” used to mean (Steps 2 and 4).** Joseph Bonneau, Cormac Herley, Paul C. van Oorschot, Frank Stajano. The Quest to Replace Passwords: A Framework for Comparative Evaluation of Web Authentication Schemes. 2012 IEEE Symposium on Security and Privacy, pp. 553–567, 2012. [doi:10.1109/SP.2012.44](https://doi.org/10.1109/SP.2012.44). Rates many ways to sign in against one list of tests. Its phishing test asks whether a stolen code still works later, and says outright that it leaves out passing the code on at once. Changing codes pass that test, as Step 2 shows. Step 4 is the case it leaves out.
- **Copying the secret (What this does not promise).** Alexandra Dmitrienko, Christopher Liebchen, Christian Rossow, Ahmad-Reza Sadeghi. On the (In)Security of Mobile Two-Factor Authentication. Financial Cryptography and Data Security (FC 2014), pp. 365–383, 2014. [doi:10.1007/978-3-662-45472-5_24](https://doi.org/10.1007/978-3-662-45472-5_24). The authors’ own test software copied a phone app’s saved secrets to another phone, which then made the same codes. They tested 2014 apps on an old version of Android, so read it for the idea and not as a report on today’s phones.
- **The fake page in real life (Step 4).** Brian Kondracki, Babak Amin Azad, Oleksii Starov, Nick Nikiforakis. Catching Transparent Phish: Analyzing and Detecting MITM Phishing Toolkits. 2021 ACM SIGSAC Conference on Computer and Communications Security (CCS ’21), pp. 36–50, 2021. [doi:10.1145/3460120.3484765](https://doi.org/10.1145/3460120.3484765). Over a year the authors confirmed 1,220 websites that passed what people typed straight on to the real site. The real ones also keep the signed-in session, which Step 4 leaves out. The count covers 22 brands and one way of looking, from March 2020 to March 2021.
- **Current US government rules (Steps 3 and 4).** David Temoshok, James L Fenton, Yee-Yin Choong, Naomi Lefkovitz, Andrew Regenscheid, Ryan Galluzzo, Justin P Richer. Digital Identity Guidelines: Authentication and Authenticator Management. NIST SP 800-63B-4, National Institute of Standards and Technology, 2025. [doi:10.6028/NIST.SP.800-63B-4](https://doi.org/10.6028/NIST.SP.800-63B-4). Sections 3.1.4 and 3.1.5 say a site must take each one-time code only once, and that these codes do not resist phishing.
- **What a passkey does differently (Step 4).** Jeff Hodges, J.C. Jones, Michael B. Jones, Akshay Kumar, Emil Lundberg (editors). Web Authentication: An API for accessing Public Key Credentials, Level 2. W3C Recommendation, 8 April 2021. [official W3C page (no DOI)](https://www.w3.org/TR/webauthn-2/). Section 5 ties each credential to one site, and the browser and the device will not use it for any other.

<!-- END GENERATED FURTHER READING -->

## Related Demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [WebAuthn](https://systemslibrarian.github.io/crypto-lab-webauthn/)
- [How Strong Is a Password](https://systemslibrarian.github.io/crypto-lab-password-strength/)
- [HTTPS Padlock](https://systemslibrarian.github.io/crypto-lab-https-padlock/)
- [Time Trust](https://systemslibrarian.github.io/crypto-lab-time-trust/)

<!-- END GENERATED RELATED DEMOS -->

---

*One of the browser demos in the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
