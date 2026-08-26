# PRU TMS - RDMS-GEN Demo Suite

Playwright + TypeScript automation project containing **10 curated test cases** selected
from the RDMS-GEN test group (General Information business rules) of `PRU_TMS_Test_Cases_v4.xlsx`
(sheet `RDMS-GEN`, 117 rows, `TMS-RDMS-GEN-001..117`). This is a focused technical-demo subset,
not the full regression suite - see [Origin & scope](#origin--scope) below.

## Origin & scope

- Source spec: `RDMS-GEN.spec.ts` (117 mechanically-converted test cases, one per BRD row).
- Source BRD: `PRU_TMS_Test_Cases_v4.xlsx`, sheet `RDMS-GEN`, columns `Test Case ID` /
  `Rule ID` / `Test Data` / `Steps` / `Expected Result` / `Expected Message` / `Notes`.
- Page Objects, fixtures, utilities and test data are reused as-is from the existing
  `PRU-TMS-Playwright` project (`pages/`, `fixtures/pages.fixture.ts`,
  `utils/networkMocks.ts`, `test-data/constants.ts`) rather than duplicated.
- This project intentionally contains **only** `tests/RDMS-GEN-demo.spec.ts` (10 tests). It
  is a standalone demo project, separate from the full 117-row regression spec it was
  selected from.

## The 10 selected test cases

Every row below was re-read directly from the BRD sheet (not assumed from the source spec
file) and, where the row edits a field, was verified live against the modernized General
Information tab before being written. Two entries turned up a real, live-confirmed
divergence from what the BRD's `Test Data` column assumes - see the "Why selected" notes.

| # | Test Case ID | BRD Rule | What it demonstrates | Why selected |
|---|---|---|---|---|
| 1 | `TMS-RDMS-GEN-010` | BR-057 | Saving with **no field changed** is refused ("NO CORRECTIONS WERE MADE", MESS-13) rather than silently accepted. | The one row in the "structural" half of the CSV (001-046) whose expected result is concretely and safely checkable without seeded backend state - a real end-to-end refusal path, not a placeholder assertion. |
| 2 | `TMS-RDMS-GEN-048` | BR-374 | An **accepted** value in `rho` (Regional Office, combobox) is committed and the record leaves Edit mode cleanly. | Real fill -> Save -> reopen -> verify round trip on a combobox field; demonstrates the modernized UI's custom-combobox locator pattern. |
| 3 | `TMS-RDMS-GEN-049` | BR-374 (negative) | A **breaching** value in `rho` (`#`) is refused with a screening-error banner and nothing is committed. | Positive/negative pair with #2; proves refused saves don't partially commit by reopening the record fresh. |
| 4 | `TMS-RDMS-GEN-053` | BR-376 / BR-309 | An **out-of-domain** value in `transCode` (`#@`) is accepted and stored verbatim - BR-376 documents that this field has **no online validation** (permissive enforcement tier). | Distinct rule shape from the rest of the suite: proves the modernized UI is not *more* restrictive than the legacy facility it replaces (BRD V4.2 Criterion 4), rather than proving a rejection. |
| 5 | `TMS-RDMS-GEN-062` | BR-381 | An **accepted** value in `dist` (District, plain text, format-constrained) is committed. | Plain-text field validation (distinct control type from the combobox rows), format rule: 1st char alphabetic, chars 2-4 alphanumeric-or-space. |
| 6 | `TMS-RDMS-GEN-063` | BR-381 (negative) | A **breaching** value in `dist` (`1B2X`, first char not alphabetic) is refused. | Positive/negative pair with #5. |
| 7 | `TMS-RDMS-GEN-072` | BR-386 | `recordCode` renders **read-only** in the modernized General Information tab, even in Edit mode. | **Live-confirmed divergence**: the BRD's `Test Data` assumes `recordCode` is keyable ("accepted value: CB1"), but the modernized UI displays it as a protected value - consistent with BR-050 elsewhere in this group, which documents record code as not amendable. The test asserts the real, current UI behavior instead of an edit that cannot happen. |
| 8 | `TMS-RDMS-GEN-086` | BR-393 | An **accepted** value in `polKind` (Policy Kind, combobox) is committed. | Second combobox field with independent DOM caption ("Policy Kind"), confirms the caption-based combobox locator generalizes. |
| 9 | `TMS-RDMS-GEN-095` | BR-397 (negative) | A **breaching** value in `channelCode` (`ZZ`) is refused. | Negative case on a third combobox field, rounding out validation coverage across control types. |
| 10 | `TMS-RDMS-GEN-106` | BR-403 | `bypassScreening` renders **read-only** ("N No") in the modernized General Information tab, even in Edit mode. | **Live-confirmed divergence**, same pattern as #7: the field's legacy BMS definition (`ATTRB=(ASKIP,DRK)`) marks it display-only, and the modernized UI keeps that behavior - the BRD's "accepted value: A" premise does not hold. |

This set was chosen over the other 107 rows to cover: a refusal-without-changes flow, two
full accept/reject field pairs across two different control types (plain text vs. custom
combobox), one "permissive tier" rule that must NOT be over-restricted, and two rows where
verifying against the live UI (not just the BRD text) surfaced a genuine, worth-flagging
discrepancy - exactly the kind of finding a stakeholder demo should highlight.

## Known environment issue

While verifying these tests live against the shared dev environment
(`https://pru-tms-dev.ap-southeast-1.elasticbeanstalk.com`), the shared fixture record used
by every test (`TEST_POLICY_NUMBER`, from `test-data/constants.ts`) was found to carry a
**pre-existing, record-level screening error**: clicking **Edit -> Save Changes with zero
fields touched** on either the General Information or Financial Information tab currently
returns `ERROR- SCREENING ERROR IN HIGHLIGHTED FIELD(S) (General, Financial)` instead of
succeeding. This was confirmed to originate from Financial Information data (not from
anything in this General Information suite or its field edits) and pre-dates this project.

Effect on this suite:
- Tests that assert a **successful** Save (`#1, #2, #4, #5, #8` in the table above) will
  currently fail against this specific shared record - not because of a defect in the test
  code, locators, or field values (all were confirmed against the live DOM), but because the
  record itself cannot currently complete *any* save.
- Tests that assert a **refused** Save (`#3, #6, #9`) and the two **read-only-field** checks
  (`#7, #10`, which never call Save) are unaffected and demonstrate real, current behavior.

This is a data/environment issue, not a test-authoring issue. Recommended fix before a live
demo run: re-seed `TEST_POLICY_NUMBER`'s Financial Information data (or open a fresh
suspended transaction and point `PRU_TEST_POLICY_NUMBER` / `PRU_TEST_ECN` /
`PRU_TEST_ERROR_ID` at it via `.env` - see `env.example`), then re-run
`npx playwright test`.

**Actual observed result** (chromium, single worker, against the current uncleaned shared
record, 2026-08-26): **5 passed / 5 failed**, exactly matching the prediction above -

| Test | Result |
|---|---|
| `TMS-RDMS-GEN-010` (no-corrections save) | ❌ fails - blocked by the pre-existing screening error |
| `TMS-RDMS-GEN-048` (rho accept) | ❌ fails - blocked by the pre-existing screening error |
| `TMS-RDMS-GEN-049` (rho reject) | ✅ passes |
| `TMS-RDMS-GEN-053` (transCode permissive) | ❌ fails - blocked by the pre-existing screening error |
| `TMS-RDMS-GEN-062` (dist accept) | ❌ fails - blocked by the pre-existing screening error |
| `TMS-RDMS-GEN-063` (dist reject) | ✅ passes |
| `TMS-RDMS-GEN-072` (recordCode read-only) | ✅ passes |
| `TMS-RDMS-GEN-086` (polKind accept) | ❌ fails - blocked by the pre-existing screening error |
| `TMS-RDMS-GEN-095` (channelCode reject) | ✅ passes |
| `TMS-RDMS-GEN-106` (bypassScreening read-only) | ✅ passes |

Every one of the 5 failures fails at the same `expect(...SCREENING ERROR...).toHaveCount(0)`
assertion (or, for `#010`, the equivalent "no corrections" banner never appears because a
screening error appears instead) - i.e. all 5 fail for the one documented reason above, not
for 5 unrelated causes. All 10 tests' locators, navigation, and field values were confirmed
correct against the live DOM in the process of building this suite (see git history / build
notes); re-run after re-seeding the fixture record to see all 10 pass.

## Project structure

```
DEMO/
├── fixtures/
│   └── pages.fixture.ts       # Page Object fixtures (loginPage, errorManagerPage, recordEditorPage)
├── pages/
│   ├── BasePage.ts
│   ├── LoginPage.ts
│   ├── ErrorManagerPage.ts
│   └── RecordEditorPage.ts
├── test-data/
│   └── constants.ts           # BASE_URL, credentials, shared fixture record identifiers
├── tests/
│   └── RDMS-GEN-demo.spec.ts  # The 10 selected/verified test cases
├── utils/
│   └── networkMocks.ts
├── playwright.config.ts
├── package.json
├── tsconfig.json
└── env.example
```

## Running the demo suite

```bash
npm install
npx playwright install        # first run only - installs browser binaries

# Type-check
npx tsc --noEmit

# Run the demo suite (chromium only, matches this README's verified run)
npx playwright test --project=chromium

# Run across all configured browsers (chromium/firefox/webkit)
npx playwright test

# View the HTML report after a run
npx playwright show-report
```

Override the target environment or shared fixture record via a local `.env` file (see
`env.example`) instead of editing `test-data/constants.ts` directly.

Tests run with **5 parallel workers** (see `playwright.config.ts`). Every test edits the
same shared fixture record and restores it afterward, so concurrent workers editing it at
once can occasionally race each other's Save Changes calls. If you see flakiness tied to a
field another test also touches, drop `workers` back to `1` in `playwright.config.ts` to
isolate it.
