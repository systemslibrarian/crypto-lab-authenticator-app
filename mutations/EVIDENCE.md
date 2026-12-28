# Mutation evidence

**Written by `scripts/mutate.mjs run`, from the run it reports. Do not hand-edit it —
re-run instead.** A sentence describing a mutation cannot be replayed, and a paragraph
describing a run is the author's side of the claim rather than the run's.

- commit: `eced7454c2eec2807b5f60fa7914cb37741ff810`
- ran at: 2026-12-28T19:27:57.005Z
- suite: `npx playwright test e2e/verdicts.spec.ts e2e/claims.spec.ts e2e/verdict-coverage.spec.ts --reporter=list --retries=0`
- unmutated baseline: 17 tests passed

| mutation | file | verdict | markers killed | bundle |
|---|---|---|---|---|
| `leading-zeros-dropped` | `src/codes/totp.ts` | **KILLED** | s1-match, s1-phone-code, s1-site-code, s2-phone-code, s2-site-code, s4-held | `13c7f48f0cd4` -> `f66279e423c5` -> `13c7f48f0cd4` |
| `any-six-digits-will-do` | `src/codes/people.ts` | **KILLED** | s2-expired, s3-old-answer, s3-other-answer | `13c7f48f0cd4` -> `a48276cc8479` -> `13c7f48f0cd4` |
| `previous-code-not-allowed` | `src/codes/people.ts` | **KILLED** | s2-still-good | `13c7f48f0cd4` -> `e14a2718cf7f` -> `13c7f48f0cd4` |
| `used-codes-forgotten` | `src/codes/people.ts` | **KILLED** | s3-twice-answer | `13c7f48f0cd4` -> `7d5f9523773f` -> `13c7f48f0cd4` |
| `code-never-passed-on` | `src/codes/people.ts` | **KILLED** | s4-fooled | `13c7f48f0cd4` -> `78f2857478f7` -> `13c7f48f0cd4` |

5/5 mutations killed, covering 12 marker assertions.

The bundle column is rule 3: the built hash had to MOVE for the mutated code to have
reached the browser, and had to come back for the tree to be restored. The enforcement
that a recorded kill actually ran is `e2e/global-teardown.ts`, not this file.
