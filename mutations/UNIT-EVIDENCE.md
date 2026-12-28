# Mechanism mutations

**Written by `scripts/mutate-unit.mjs` from the run it reports. Do not edit it; run it again.**

- commit: `248c5ef0d743133758c23c62de44c74bd5471d96`
- unmutated: 14 tests passed, bundle `13c7f48f0cd4`
- restored afterwards: yes, same bundle and all tests passing

| Break this | File | Named test | Result | Bundle |
|---|---|---|---|---|
| the bank accepts any six digits | `src/codes/people.ts` | `other site` | **KILLED** | `a48276cc8479` |
| the bank accepts codes two steps old | `src/codes/people.ts` | `accepts current and previous only` | **KILLED** | `b8ee1de7909e` |
| the bank also accepts the next step | `src/codes/people.ts` | `accepts current and previous only` | **KILLED** | `33c7fa7ce90e` |
| the bank forgets which step was used | `src/codes/people.ts` | `one use: the same code` | **KILLED** | `7d5f9523773f` |
| leading zeros are dropped | `src/codes/totp.ts` | `six digits are the last six of eight` | **KILLED** | `f66279e423c5` |
| the truncation always uses the first four bytes | `src/codes/totp.ts` | `rfc 4226 appendix d` | **KILLED** | `f65d2be018aa` |
| the bank refuses a code because the fake page sent it | `src/codes/people.ts` | `negative claim` | **KILLED** | `94ade5dc9d16` |
| the bank waits between checking a code and remembering it | `src/codes/people.ts` | `one use holds when both sign-ins arrive together` | **KILLED** | `5a8f352274ce` |
