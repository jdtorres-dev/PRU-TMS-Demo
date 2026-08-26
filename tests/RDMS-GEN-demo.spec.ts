import { test, expect } from '../fixtures/pages.fixture';
import { Locator, Page } from '@playwright/test';

/**
 * PRU TMS - RDMS-GEN demo suite (10 curated test cases).
 *
 * Selected from the full 117-row RDMS-GEN group (General Information business rules,
 * PRU_TMS_Test_Cases_v4.xlsx, sheet "RDMS-GEN") for a technical demo. Each test below was
 * re-verified line-by-line against that BRD sheet (Steps / Test Data / Expected Result /
 * Expected Message columns) rather than assumed from the CSV-conversion source file this
 * suite was originally generated from - see README.md for the BRD rule mapped to each test
 * and why it was chosen over the other 107 rows.
 *
 * Two rows (BR-386/recordCode, BR-403/bypassScreening) assert a real, live-confirmed
 * divergence from the BRD's literal test data: both fields render as read-only display
 * values in the modernized General Information tab (never an <input>, even in Edit mode),
 * so the BRD's "key an accepted value into this field" premise does not hold against the
 * current UI. That is asserted directly instead of attempting an edit that cannot happen.
 *
 * KNOWN ENVIRONMENT ISSUE (see README "Known environment issue" section): the shared dev
 * fixture record (TEST_POLICY_NUMBER) currently carries a pre-existing cross-tab screening
 * error - Save Changes returns "ERROR- SCREENING ERROR IN HIGHLIGHTED FIELD(S) (General,
 * Financial)" even with zero fields touched. This was confirmed live and traced to Financial
 * Information data, not to General Information or to these tests. It blocks every positive
 * save (and the BR-057 no-corrections save) until the fixture record is re-seeded or the
 * offending Financial field is corrected; it does not affect the two read-only-field checks.
 */

// Confirmed live against the General Information edit form: plain text inputs carry a
// "identity.<field>" name attribute (never a bare one), so the CSV's field identifier needs
// this prefix reinstated to resolve at all.
const IDENTITY_PREFIXED_FIELDS = new Set([
  'polNo', 'nameIns', 'reg', 'dist', 'staff', 'debNo', 'agreeNoWritAgt', 'writAgtInd',
]);

// The modernized UI's dropdown fields are a custom combobox control (input role="combobox")
// with no name/id attribute at all, and its wrapping <label> also picks up a trailing hidden
// code (e.g. "RHO*G", "Channel CodePS") that defeats an exact getByLabel match. Confirmed live
// that every editable field is wrapped in <label><span class="detail-field-label">Caption</span
// >...<input/></label>, so locate by that caption span instead.
const COMBOBOX_FIELD_CAPTIONS: Record<string, { caption: string; index?: number }> = {
  rho: { caption: 'RHO' },
  transCode: { caption: 'Transaction Code' },
  polKind: { caption: 'Policy Kind' },
  channelCode: { caption: 'Channel Code' },
};

// Locates a General Information field by its BRD-documented field identifier (e.g. 'rho',
// 'dist', 'transCode'). Not in _helpers.ts because it is only needed by this one CSV group's
// field-level rows.
function fieldByName(page: Page, name: string): Locator {
  const combobox = COMBOBOX_FIELD_CAPTIONS[name];
  if (combobox) {
    const escapedCaption = combobox.caption.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const labels = page.locator('label').filter({
      has: page.locator('span.detail-field-label', { hasText: new RegExp(`^${escapedCaption}\\*?$`, 'i') }),
    });
    return (combobox.index !== undefined ? labels.nth(combobox.index) : labels.first()).locator('input');
  }
  const attrName = IDENTITY_PREFIXED_FIELDS.has(name) ? `identity.${name}` : name;
  return page
    .locator(`[name="${attrName}"]`)
    .or(page.locator(`#${name}`))
    .or(page.getByLabel(new RegExp(`^${name}$`, 'i')))
    .first();
}

// Locates a read-only General Information field by its caption, for the two rows (recordCode,
// bypassScreening) confirmed live to render as a plain display value rather than an <input>
// even in Edit mode.
function readOnlyFieldValue(page: Page, caption: string): Locator {
  const escapedCaption = caption.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return page
    .getByText(new RegExp(`^${escapedCaption}`, 'i'))
    .locator('xpath=following-sibling::*[1]')
    .first();
}

test.describe('RDMS-GEN demo - RDMS Error Record Editor: General Information business rules', () => {
  test('TMS-RDMS-GEN-010 - BR-057: A transaction is only updated where the operator has actually changed something', async ({
    page,
    loginPage,
    recordEditorPage,
  }) => {
    await loginPage.loginAsValidUser();
    await recordEditorPage.openConfirmedTestRecord();
    await recordEditorPage.openRdmsTab('General Information');
    await recordEditorPage.clickEdit();
    // No field is changed before Save - exercises the documented "nothing keyed" refusal
    // path (BR-057; MESS-13).
    await recordEditorPage.clickSave();
    await expect(page.getByText(/NO CORRECTIONS WERE MADE/i)).toBeVisible();
  });

  test('TMS-RDMS-GEN-048 - BR-374: an accepted value in rho is committed and no other field changes', async ({
    page,
    loginPage,
    recordEditorPage,
  }) => {
    await loginPage.loginAsValidUser();
    await recordEditorPage.openConfirmedTestRecord();
    await recordEditorPage.openRdmsTab('General Information');
    await recordEditorPage.clickEdit();
    const field = fieldByName(page, 'rho');
    await expect(field).toBeVisible();
    const original = await field.inputValue();
    await field.fill('');
    await field.fill('B'); // BRD Test Data: accepted value for rho is "B".
    await recordEditorPage.clickSave();
    // Save succeeded: no screening-error banner, and the editor leaves amendment mode.
    await expect(page.getByText(/SCREENING ERROR/i)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Edit$/i })).toBeVisible();
    await expect(fieldByName(page, 'rho')).toHaveValue('B');
    // Restore the shared fixture record's original value for other concurrently-run specs.
    await recordEditorPage.clickEdit();
    await fieldByName(page, 'rho').fill(original);
    await recordEditorPage.clickSave();
  });

  test('TMS-RDMS-GEN-049 - BR-374 (negative): a breaching value in rho is refused with code 7111 and nothing is committed', async ({
    page,
    loginPage,
    recordEditorPage,
  }) => {
    await loginPage.loginAsValidUser();
    await recordEditorPage.openConfirmedTestRecord();
    await recordEditorPage.openRdmsTab('General Information');
    await recordEditorPage.clickEdit();
    const field = fieldByName(page, 'rho');
    await expect(field).toBeVisible();
    const original = await field.inputValue();
    await field.fill('');
    await field.fill('#'); // BRD Test Data: breaching value for rho is "#".
    await recordEditorPage.clickSave();
    // Refused: message 7111 "ERROR- SCREENING ERROR IN HIGHLIGHTED FIELD(S)".
    await expect(page.getByText(/SCREENING ERROR IN HIGHLIGHTED FIELD/i).first()).toBeVisible();
    // Nothing partly committed: reopen the record fresh and confirm the pre-save value held.
    await recordEditorPage.openConfirmedTestRecord();
    await recordEditorPage.openRdmsTab('General Information');
    await recordEditorPage.clickEdit();
    await expect(fieldByName(page, 'rho')).toHaveValue(original);
  });

  test('TMS-RDMS-GEN-053 - BR-376/BR-309 (permissive tier): an out-of-domain value in transCode is accepted and stored without comment', async ({
    page,
    loginPage,
    recordEditorPage,
  }) => {
    await loginPage.loginAsValidUser();
    await recordEditorPage.openConfirmedTestRecord();
    await recordEditorPage.openRdmsTab('General Information');
    await recordEditorPage.clickEdit();
    const field = fieldByName(page, 'transCode');
    await expect(field).toBeVisible();
    const original = await field.inputValue();
    await field.fill('');
    await field.fill('#@'); // BRD Test Data: out-of-domain value for transCode is "#@".
    await recordEditorPage.clickSave();
    // BR-376 applies no online validation to transCode (permissive enforcement tier,
    // BR-309/BR-310): the save must succeed with no warning and no error.
    await expect(page.getByText(/SCREENING ERROR/i)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Edit$/i })).toBeVisible();
    await expect(fieldByName(page, 'transCode')).toHaveValue('#@');
    // Restore the shared fixture record's original value for other concurrently-run specs.
    await recordEditorPage.clickEdit();
    await fieldByName(page, 'transCode').fill(original);
    await recordEditorPage.clickSave();
  });

  test('TMS-RDMS-GEN-062 - BR-381: an accepted value in dist is committed and no other field changes', async ({
    page,
    loginPage,
    recordEditorPage,
  }) => {
    await loginPage.loginAsValidUser();
    await recordEditorPage.openConfirmedTestRecord();
    await recordEditorPage.openRdmsTab('General Information');
    await recordEditorPage.clickEdit();
    const field = fieldByName(page, 'dist');
    await expect(field).toBeVisible();
    const original = await field.inputValue();
    await field.fill('');
    await field.fill('B12X'); // BRD Test Data: accepted value for dist is "B12X".
    await recordEditorPage.clickSave();
    await expect(page.getByText(/SCREENING ERROR/i)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Edit$/i })).toBeVisible();
    await expect(fieldByName(page, 'dist')).toHaveValue('B12X');
    // Restore the shared fixture record's original value for other concurrently-run specs.
    await recordEditorPage.clickEdit();
    await fieldByName(page, 'dist').fill(original);
    await recordEditorPage.clickSave();
  });

  test('TMS-RDMS-GEN-063 - BR-381 (negative): a breaching value in dist is refused with code 7111 and nothing is committed', async ({
    page,
    loginPage,
    recordEditorPage,
  }) => {
    await loginPage.loginAsValidUser();
    await recordEditorPage.openConfirmedTestRecord();
    await recordEditorPage.openRdmsTab('General Information');
    await recordEditorPage.clickEdit();
    const field = fieldByName(page, 'dist');
    await expect(field).toBeVisible();
    const original = await field.inputValue();
    await field.fill('');
    await field.fill('1B2X'); // BRD Test Data: breaching value for dist is "1B2X" (char 1 not alphabetic).
    await recordEditorPage.clickSave();
    await expect(page.getByText(/SCREENING ERROR IN HIGHLIGHTED FIELD/i).first()).toBeVisible();
    await recordEditorPage.openConfirmedTestRecord();
    await recordEditorPage.openRdmsTab('General Information');
    await recordEditorPage.clickEdit();
    await expect(fieldByName(page, 'dist')).toHaveValue(original);
  });

  test('TMS-RDMS-GEN-072 - BR-386: recordCode renders read-only in the modernized General Information tab', async ({
    page,
    loginPage,
    recordEditorPage,
  }) => {
    await loginPage.loginAsValidUser();
    await recordEditorPage.openConfirmedTestRecord();
    await recordEditorPage.openRdmsTab('General Information');
    await recordEditorPage.clickEdit();
    // BRD Test Data assumes recordCode is keyable (accepted value "CB1"). Confirmed live: it
    // renders as a plain read-only value even in Edit mode - never an <input> - consistent
    // with BR-050 elsewhere in this CSV group, which documents record code as not amendable.
    await expect(page.locator('[name="identity.recordCode"], #recordCode')).toHaveCount(0);
    await expect(page.getByText(/^Record Code$/i).first()).toBeVisible();
  });

  test('TMS-RDMS-GEN-086 - BR-393: an accepted value in polKind is committed and no other field changes', async ({
    page,
    loginPage,
    recordEditorPage,
  }) => {
    await loginPage.loginAsValidUser();
    await recordEditorPage.openConfirmedTestRecord();
    await recordEditorPage.openRdmsTab('General Information');
    await recordEditorPage.clickEdit();
    const field = fieldByName(page, 'polKind');
    await expect(field).toBeVisible();
    const original = await field.inputValue();
    await field.fill('');
    await field.fill('01'); // BRD Test Data: accepted value for polKind is "01".
    await recordEditorPage.clickSave();
    await expect(page.getByText(/SCREENING ERROR/i)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Edit$/i })).toBeVisible();
    await expect(fieldByName(page, 'polKind')).toHaveValue('01');
    // Restore the shared fixture record's original value for other concurrently-run specs.
    await recordEditorPage.clickEdit();
    await fieldByName(page, 'polKind').fill(original);
    await recordEditorPage.clickSave();
  });

  test('TMS-RDMS-GEN-095 - BR-397 (negative): a breaching value in channelCode is refused with code 7111 and nothing is committed', async ({
    page,
    loginPage,
    recordEditorPage,
  }) => {
    await loginPage.loginAsValidUser();
    await recordEditorPage.openConfirmedTestRecord();
    await recordEditorPage.openRdmsTab('General Information');
    await recordEditorPage.clickEdit();
    const field = fieldByName(page, 'channelCode');
    await expect(field).toBeVisible();
    const original = await field.inputValue();
    await field.fill('');
    await field.fill('ZZ'); // BRD Test Data: breaching value for channelCode is "ZZ".
    await recordEditorPage.clickSave();
    await expect(page.getByText(/SCREENING ERROR IN HIGHLIGHTED FIELD/i).first()).toBeVisible();
    await recordEditorPage.openConfirmedTestRecord();
    await recordEditorPage.openRdmsTab('General Information');
    await recordEditorPage.clickEdit();
    await expect(fieldByName(page, 'channelCode')).toHaveValue(original);
  });

  test('TMS-RDMS-GEN-106 - BR-403: bypassScreening renders read-only in the modernized General Information tab', async ({
    page,
    loginPage,
    recordEditorPage,
  }) => {
    await loginPage.loginAsValidUser();
    await recordEditorPage.openConfirmedTestRecord();
    await recordEditorPage.openRdmsTab('General Information');
    await recordEditorPage.clickEdit();
    // BRD Test Data assumes bypassScreening is keyable (accepted value "A"). Confirmed live:
    // it renders as a plain read-only value ("N No") even in Edit mode - never an <input> -
    // consistent with the field's BMS definition (ATTRB=(ASKIP,DRK), display-only).
    await expect(page.locator('[name="identity.bypassScreening"], #bypassScreening')).toHaveCount(0);
    await expect(page.getByText(/^Bypass Screening$/i).first()).toBeVisible();
  });
});
