# rq-3ex7

## A unit test that was green before its fix

**What happened.** A test for a fit check with a scrolled text box set `element.scrollTop = 40` and passed without the fix it was written for.

**Why.** jsdom does no layout and ignored the assignment, so `scrollTop` stayed 0. The test was first run together with the fix's edit script, and its passing "red" run was what gave it away.

**Cost.** One rewrite of the test.

**Prevent by.** In a component test, give a layout value with `Object.defineProperty(element, 'scrollTop', { value: 40 })`, never by assignment, and see the test fail before the fix is in the file.

**Seen before.** Not found in `docs/retrospectives/`.
