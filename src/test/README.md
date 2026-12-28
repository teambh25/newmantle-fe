# Test harness

Vitest + React Testing Library + user-event. This document holds rules only. How each helper works is explained in its own code.

## Principles

### 1. Test behavior, not implementation

- Check "in this state, doing this, results in that". Do not verify internal call order, internal state/ref names, or component structure
- Check results from the outside: requests the server received (`gameServer.requests`), hook return values, what is visible on screen, stored `localStorage` values, recorded Amplitude events
- Find screen elements by role and accessible name (`getByRole("button", { name: "힌트" })`). Rely on CSS classes or DOM structure only when there is no other way
- Do not assert on copy (toast/notice text). Check only presence, absence, and which options exist
- Do not verify the same rule more than once across domain logic, screen, and analytics events (Amplitude), and within one layer do not repeat it for each target (component or kind). Verify shared behavior once, where its rule is defined, and verify separately only what differs per target. For a rule checked in logic, the screen test checks only that it reaches the button
- Prefer logic tests over screen tests. Split code that holds rules (calculations, state, timers) into the lowest unit that can be tested without UI (pure functions in `utils`, custom hooks) and test it there. Write screen tests only for flows that need the real screen (timing, focus, dialogs opening and closing, several components working together), with one representative case per flow
- When the structure makes a rule hard to test at a low level (a rule embedded in a component, the same logic repeated across components, wiring that no test can catch), do not work around it with complex screen tests. Propose an implementation change to the user (extract a pure function or hook, merge repeated logic into one shared hook) and change the implementation only after approval
- Match the effort to how much the rule matters to the business logic. Test important rules at the lowest unit, proposing a structure change if needed. For the rest, check a few representative flows and do not change structure for them
- Do not test what has no app logic: behavior the library provides (Radix closing a dialog by ESC / X / outside click), or elements always shown regardless of state. Put how the screen looks in the Verification section of the task's `plan.md` and check it on screen
- Do not unit-test delegation or mapping code with no branches or rules. Check that such code is wired up through the representative flow test, not a separate test per target; the flow covers one target, and other targets' wiring is checked only where it differs. Test first where there are branches, boundaries, and business rules, and the failure paths (request failure, timeout, invalid stored value)
- Things checked by eye (layout, color, real-phone behavior) and visual or perceived timing (animation speed, flicker, delay the user feels) are not tested in code; add them to the Verification section of the task's `plan.md`
- Test a delay (`setTimeout`, "after 5 seconds") only when it changes what the user sees or a request result (a window opening late, a notice dismissing itself, a request timing out). Never wait for real time; use fake timers (see "Time and timezone"). Do not test timers that change no user-facing result (library internals, animations)
- A test for a one-time situation (stored data from before a deploy, a temporary transition) gets a comment saying which situation it covers and when it can be deleted (e.g. "after the day of the deploy that adds this field")
- Results must not depend on test order, the current time, random values (`crypto.randomUUID` etc.), or the order of ties in a sort. Fix time with `clock.ts`; check sorted output with data that has no tied ranks, or test the tie rule directly

#### Analytics (Amplitude)

- Verify only two things: which action sends (or blocks) which event, and any transformation or mapping done only right before sending
- Do not re-verify, in the event payload, values already verified in another module or passed through unchanged
- Do not split call-count limits into several cases with loose upper bounds ("at most N times"). Verify deduplication only through its core rule (once per same state, zero when the condition is not met) with pure functions or 1–2 representative scenarios

### 2. Mock only external boundaries

Mock only what talks to or records in an outside service. Use real code for hooks, components, `utils`, and UI libraries.

| Target | Fake | File |
|---|---|---|
| Game server API | fake server intercepting `fetch`; `api.ts` stays real | `fakeGameServer.ts` |
| Feedback Apps Script web app | intercepts only `fetch` to the web-app URL | `fakeFeedbackScript.ts` |
| Supabase | fixed as guest (no session) | `setup.ts` |
| Amplitude, Sentry, `canvas-confetti` | spies | `setup.ts` |
| Time, device timezone | fake timers + `process.env.TZ` | `clock.ts` |
| Browser online state (`navigator.onLine`) | getter spy | `network.ts` |
| Touch device (`matchMedia("(pointer: coarse)")`) | `matchMedia` stub; PC by default | `device.ts` |
| Canvas (jsdom has none) | records drawn text only | `canvas.ts` |

- Do not `vi.mock` `api.ts` or hooks. Intercepting at HTTP keeps tests valid when the client changes and lets tests check request paths (date, rank)
- Use fakes in two ways. Queries (guess results, stats, session) are stubs that only supply responses; do not verify whether or how often they were called. Verify calls only where the call itself is the rule: requests that leave a record outside (hint and give-up are recorded in server stats, feedback submission), Amplitude and Sentry sends, and cases where what is requested is the rule (hint rank, date)
- The fake server and fake web app imitate the real API by hand, so tests keep passing if the real responses change. When a spec in `docs/api/` changes, update `fakeGameServer.ts` with it
- For a different mock in one file, override it there with `vi.mock` (e.g. a logged-in session). Include every method the rendered screen calls; a missing one still passes the test but causes an unhandled rejection

### 3. Write the cases in the docs first

- For each task, write the cases in the Verification section of `docs/specs/<task>/plan.md` (precondition / action / expected), as behavior sentences without IDs
- Base the cases on the decisions in `plan.md` and `decisions.md`. Do not change cases to match implementation notes
- Name each test by the behavior it checks, matching the case sentence: `it("힌트를 받을 수 없을 때까지 반복 → 999부터 20까지 15회", ...)`. No case IDs in test names or comments. Run a subset by name: `npx vitest run -t "힌트"`
- When adding or changing a case, update the doc first, then the test. Once it passes, update the Phase progress in `plan.md`

### 4. TDD: test first, see it fail, then implement

1. Write the cases in the Verification section of `plan.md`
2. Write the tests
3. Run them and **confirm they fail for the right reason**: the behavior is not implemented yet (not a typo or a missing mock). A test that passes from the start does not distinguish the bug, so revisit the case
4. Implement until they pass
5. When adding tests to code that already exists, break the rule in an isolated copy (git worktree) and confirm the tests fail (mutation check). No need to ask first. Never edit implementation files in the working tree, even temporarily
   - What to break: comparisons and boundaries (`>`↔`>=`, `20`↔`19`), conditions (`&&`↔`||`, drop a `!`), remove a branch, change a return or stored value, change a value sent in a request (rank, date)

## Harness rules

- Do not restore `localStorage`, `sessionStorage`, the URL, the fake server, mocks, or timers inside a test. `setup.ts` resets them around every test
- Fix the date and time with `setClock` from `clock.ts`, not by calling `vi.useFakeTimers()` again
- To test logic that runs after a delay, install fake timers including `setTimeout` in that test and advance them with `vi.advanceTimersByTime()`. With user-event, pass `advanceTimers: vi.advanceTimersByTime` to `userEvent.setup`
- In date-sensitive tests, write the expected date literally instead of using `GAME_DATE`
- Render the game screen with `setup()` from `formHarness.tsx`. For other screens with a Radix dialog, pass `pointerEventsCheck: 0` to `userEvent.setup`
- Wrap screens that use React Query in `QueryClientProvider` with `retry: false`, and mock `useRouter` from `next/navigation`
- Simulate a refresh with `unmount()` and a new render
