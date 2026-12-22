import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { LeadPage } from '../pages/LeadPage';
import { EnvConfig } from '../utils/EnvConfig';
import { ReportHelper } from '../utils/ReportHelper';
import { DataGenerator } from '../test-data/dynamic/dataGenerator';

test.describe('BVB Admin Lead Management E2E Tests', () => {
  let loginPage: LoginPage;
  let leadPage: LeadPage;

  test.beforeEach(async ({ page }) => {
    // Triples the default timeout to handle slow staging environment APIs
    test.slow();

    loginPage = new LoginPage(page);
    leadPage = new LeadPage(page);

    // 1. Login to BVB Admin Portal (Step 1)
    console.log('Logging in with Admin credentials...');
    await loginPage.navigate();
    const adminCreds = EnvConfig.getRoleCredentials('Admin');
    await loginPage.login(adminCreds.email, adminCreds.password);

    // Expect redirect to dashboard
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20000 });
    console.log('Dashboard displayed successfully.');
  });

  test.afterEach(async ({}, testInfo) => {
    await ReportHelper.saveTestReport(testInfo, 'lead');
  });

  // Scenario 1: Create New Tenant Lead with Existing Contact
  test('should create new tenant lead with an existing contact', async ({ page }) => {
    // Generate dynamic fake profile for a contact to be created first so it exists in database
    const profile = DataGenerator.generateFakeUserProfile();
    profile.firstName = profile.firstName.replace(/[^a-zA-Z]/g, '');
    profile.lastName = profile.lastName.replace(/[^a-zA-Z]/g, '');
    const fullName = `${profile.firstName} ${profile.lastName}`;
    console.log(`Pre-creating an existing contact to avoid duplicates: Name = ${fullName}, Mobile = ${profile.phone}`);

    // 2. Navigate to Lead → Lead Listing (Step 2)
    console.log('Navigating to Lead Listing page...');
    await leadPage.navigateToLeads();
    await expect(page).toHaveURL(/\/lead/, { timeout: 15000 });

    // 3. Click '+ Add' button to open lead modal for pre-creating contact
    console.log('Opening Lead modal to create the contact first...');
    await leadPage.clickAddButton();
    await expect(leadPage.leadModal).toBeVisible({ timeout: 10000 });

    // Select Tenant lead type to make the Manage button visible
    await leadPage.selectLeadType('Tenant');
    await expect(leadPage.manageButton).toBeVisible({ timeout: 5000 });

    // Click Manage to open Create Contact modal
    await leadPage.clickManageButton();
    await expect(leadPage.contactModal).toBeVisible({ timeout: 10000 });

    // Fill contact details and save it
    await leadPage.fillContactDetails(profile.firstName, profile.lastName, profile.phone, profile.email);
    await leadPage.saveContact();
    await expect(leadPage.contactModal).toBeHidden({ timeout: 10000 });
    console.log('Contact created successfully. Closing the Lead modal without saving the lead...');

    // Close the lead modal so that the contact exists in DB, but has no lead
    await leadPage.closeLeadButton.click();
    await expect(leadPage.leadModal).toBeHidden({ timeout: 10000 });

    // Now, perform the actual E2E flow for Scenario 1:
    console.log('--- Starting actual E2E Existing Contact flow ---');
    
    // Click '+ Add' button (Step 3)
    console.log('Clicking "+ Add" button...');
    await leadPage.clickAddButton();

    // VP-01: Verify Lead popup opens successfully
    console.log('[VP-01] Verifying Lead form popup is open...');
    await expect(leadPage.leadModal).toBeVisible({ timeout: 10000 });
    console.log('Lead form popup is open.');

    // Step 4: Verify mandatory fields: Lead Type, Contact, Source
    console.log('Verifying mandatory fields (Lead Type, Contact, Source) are visible...');
    await expect(leadPage.leadTypeDropdown).toBeVisible({ timeout: 5000 });
    
    // Select Lead Type (Step 5)
    console.log('Selecting Lead Type: Tenant...');
    await leadPage.selectLeadType('Tenant');

    // Contact input and Source dropdown should be visible now
    await expect(leadPage.contactInput).toBeVisible({ timeout: 5000 });
    await expect(leadPage.sourceDropdown).toBeVisible({ timeout: 5000 });
    console.log('Mandatory fields verified successfully.');

    // Step 6: Enter Contact Number/Name (Existing Contact search)
    // We search for our newly created contact's mobile number or name with retry logic to withstand API cold-starts
    console.log(`Entering contact search: "${profile.firstName}"...`);
    const suggestions = page.locator('[role="option"]');
    let suggestionsVisible = false;
    
    for (let i = 0; i < 3; i++) {
      await leadPage.enterContactSearch(profile.firstName);
      try {
        console.log(`[VP-02] Verifying search dropdown displays options (attempt ${i + 1})...`);
        await expect(suggestions.first()).toBeVisible({ timeout: 10000 });
        suggestionsVisible = true;
        break;
      } catch (err) {
        console.log(`[VP-02] Suggestions not visible on attempt ${i + 1}. Retrying search...`);
        await leadPage.contactInput.fill('');
        await page.waitForTimeout(2000);
      }
    }
    expect(suggestionsVisible).toBe(true);
    console.log('Search suggestions visible.');

    // Step 8A: Select contact from dropdown
    console.log(`Selecting contact matching "${fullName}" from suggestions...`);
    await leadPage.selectContactFromSuggestions(fullName);

    // Step 11: Select Source
    console.log('Selecting Source: Website...');
    await leadPage.selectSource('Website');

    // Step 12: Verify form data (Lead Type, Contact, Source populated)
    console.log('Verifying form data is populated...');
    const leadTypeVal = await leadPage.leadTypeDropdown.textContent();
    expect(leadTypeVal).toContain('Tenant');

    const sourceVal = await leadPage.sourceDropdown.textContent() || '';
    expect(sourceVal.trim().length).toBeGreaterThan(0);

    // Step 13: Click Save
    console.log('Saving Lead form...');
    await leadPage.saveLead();

    // VP-06: Verify Lead saved successfully & VP-07: Success message displayed
    console.log('[VP-07] Waiting for success toast notification...');
    const toastText = await leadPage.getSuccessToastText();
    console.log(`Received toast message: "${toastText}"`);
    expect(toastText.toLowerCase()).toMatch(/(saved|success|created)/);

    // Step 15: Verify popup closes
    console.log('Verifying Lead form popup closes...');
    await expect(leadPage.leadModal).toBeHidden({ timeout: 15000 });
    console.log('[VP-06] Lead saved and popup closed successfully.');

    // Step 16: Verify lead listing
    console.log('Reloading the Lead Listing page to refresh the table...');
    await page.reload({ waitUntil: 'domcontentloaded' });

    // VP-08: Verify new lead visible in listing table
    console.log('[VP-08] Verifying lead is visible in table...');
    const isVisible = await leadPage.isLeadVisibleInTable(profile.firstName);
    expect(isVisible).toBe(true);
    console.log('New lead is successfully displayed in Lead Listing table.');
  });

  // TC-01: Create lead with unique number
  test('TC-01: Create lead with unique number', async ({ page }) => {
    // Generate dynamic fake profile for a new contact using EN_IN Indian locale
    const profile = DataGenerator.generateFakeUserProfile();
    profile.firstName = profile.firstName.replace(/[^a-zA-Z]/g, '');
    profile.lastName = profile.lastName.replace(/[^a-zA-Z]/g, '');
    const fullName = `${profile.firstName} ${profile.lastName}`;
    console.log(`Generated random contact details: Name = ${fullName}, Mobile = ${profile.phone}, Email = ${profile.email}`);

    // 2. Navigate to Lead → Lead Listing (Step 2)
    console.log('Navigating to Lead Listing page...');
    await leadPage.navigateToLeads();
    await expect(page).toHaveURL(/\/lead/, { timeout: 15000 });
    console.log('Lead Listing page displayed.');

    // 3. Click '+ Add' button (Step 3)
    console.log('Clicking "+ Add" button...');
    await leadPage.clickAddButton();

    // VP-01: Verify Lead popup opens successfully
    console.log('[VP-01] Verifying Lead form popup is open...');
    await expect(leadPage.leadModal).toBeVisible({ timeout: 10000 });

    // Select Lead Type (Step 5)
    console.log('Selecting Lead Type: Tenant...');
    await leadPage.selectLeadType('Tenant');
    await expect(leadPage.manageButton).toBeVisible({ timeout: 5000 });

    // Step 8B: Click Manage button
    console.log('Clicking Manage button to open Create Contact modal...');
    await leadPage.clickManageButton();

    // VP-03: Verify Contact Management form opens successfully
    console.log('[VP-03] Verifying Create Contact modal is visible...');
    await expect(leadPage.contactModal).toBeVisible({ timeout: 10000 });
    console.log('Create Contact modal is open.');

    // Step 9B: Fill contact details
    console.log('Filling contact details...');
    await leadPage.fillContactDetails(profile.firstName, profile.lastName, profile.phone, profile.email);

    // Step 10B: Click Save
    console.log('Clicking Save button in Create Contact modal...');
    await leadPage.saveContact();

    // VP-04: Verify new contact creation succeeds (Modal should be hidden)
    console.log('[VP-04] Verifying contact modal closed...');
    await expect(leadPage.contactModal).toBeHidden({ timeout: 10000 });
    console.log('Contact created successfully.');

    // VP-05: Verify contact auto-selects after creation
    console.log('[VP-05] Verifying contact is auto-selected in Lead form...');
    const contactInputVal = await leadPage.contactInput.inputValue();
    const modalText = await leadPage.leadModal.textContent() || '';
    const isSelected = contactInputVal.includes(profile.phone) || 
                       contactInputVal.includes(profile.firstName) || 
                       modalText.includes(profile.phone) || 
                       modalText.includes(fullName);
    expect(isSelected).toBe(true);
    console.log(`Verified new contact "${fullName}" is selected on Lead form.`);

    // Step 11: Select Source
    console.log('Selecting Source: WhatsApp...');
    await leadPage.selectSource('WhatsApp');

    // Step 12: Verify form data (Lead Type, Contact, Source populated)
    console.log('Verifying form data is populated...');
    const leadTypeVal = await leadPage.leadTypeDropdown.textContent();
    expect(leadTypeVal).toContain('Tenant');

    const sourceVal = await leadPage.sourceDropdown.textContent() || '';
    expect(sourceVal.trim().length).toBeGreaterThan(0);

    // Step 13: Click Save
    console.log('Saving Lead form...');
    await leadPage.saveLead();

    // VP-06: Verify Lead saved successfully & VP-07: Success message displayed
    console.log('[VP-07] Waiting for success toast notification...');
    const toastText = await leadPage.getSuccessToastText();
    console.log(`Received toast message: "${toastText}"`);
    expect(toastText.toLowerCase()).toMatch(/(saved|success|created)/);

    // Step 15: Verify popup closes
    console.log('Verifying Lead form popup closes...');
    await expect(leadPage.leadModal).toBeHidden({ timeout: 15000 });
    console.log('[VP-06] Lead saved and popup closed successfully.');

    // Step 16: Verify lead listing
    console.log('Reloading the Lead Listing page to refresh the table...');
    await page.reload({ waitUntil: 'domcontentloaded' });

    // VP-08: Verify new lead visible in listing table
    console.log('[VP-08] Verifying lead is visible in table...');
    const isVisible = await leadPage.isLeadVisibleInTable(profile.firstName);
    expect(isVisible).toBe(true);
    console.log('New lead is successfully displayed in Lead Listing table.');
  });

  // TC-02 & TC-05: Same-day duplicate lead validation
  test('TC-02 & TC-05: Same-day duplicate lead validation and toast message check', async ({ page }) => {
    const profile = DataGenerator.generateFakeUserProfile();
    profile.firstName = profile.firstName.replace(/[^a-zA-Z]/g, '');
    profile.lastName = profile.lastName.replace(/[^a-zA-Z]/g, '');
    const fullName = `${profile.firstName} ${profile.lastName}`;
    console.log(`[TC-02] Generating contact details: Name = ${fullName}, Mobile = ${profile.phone}`);

    // 1. Navigate to Lead Listing page
    await leadPage.navigateToLeads();

    // 2. Create the first lead successfully
    await leadPage.clickAddButton();
    await leadPage.selectLeadType('Tenant');
    await leadPage.clickManageButton();
    await leadPage.fillContactDetails(profile.firstName, profile.lastName, profile.phone, profile.email);
    await leadPage.saveContact();
    await leadPage.selectSource('Website');
    await leadPage.saveLead();

    // Expect first lead saved successfully
    const firstToast = await leadPage.getSuccessToastText();
    console.log(`[TC-02] First lead creation toast: "${firstToast}"`);
    await expect(leadPage.leadModal).toBeHidden({ timeout: 15000 });

    // 3. Try to create second lead with the same phone number on the same day
    console.log('[TC-02] Creating second lead with same phone on same day...');
    await leadPage.clickAddButton();
    await leadPage.selectLeadType('Tenant');

    // Search and select our contact
    console.log(`[TC-02] Searching for contact: "${profile.phone}"...`);
    await leadPage.enterContactSearch(profile.phone);
    await leadPage.selectContactFromSuggestions(profile.phone);
    await leadPage.selectSource('Website');

    // Click Save (expecting duplicate block)
    console.log('[TC-02] Saving second lead (expecting block)...');
    await leadPage.saveLead();

    // TC-05: Verify duplicate lead toast message
    console.log('[TC-05] Verifying duplicate lead toast message...');
    const errorToastText = await leadPage.getSuccessToastText();
    console.log(`[TC-05] Received toast message: "${errorToastText}"`);
    expect(errorToastText.toLowerCase()).toContain('already existed');

    // TC-02: Verify that same-day duplicate lead creation is blocked (modal remains open)
    console.log('[TC-02] Verifying lead form modal is not closed...');
    await expect(leadPage.leadModal).toBeVisible();
    console.log('[TC-02] Verified same-day duplicate lead creation is blocked successfully.');

    // Cleanup: close the modal
    await leadPage.closeLeadButton.click();
    await expect(leadPage.leadModal).toBeHidden({ timeout: 10000 });
  });

  // TC-03 & TC-04: Next-day duplicate lead validation
  test('TC-03 & TC-04: Next-day duplicate lead validation and verify duplicate label/tag', async ({ page }) => {
    // Target mobile number with pre-existing lead from a previous day
    const targetMobile = '9876543210';
    console.log(`[TC-03] Checking next-day duplicate validation using mobile: "${targetMobile}"...`);

    // 1. Navigate to Lead Listing page
    await leadPage.navigateToLeads();

    // 2. Click '+ Add' button
    await leadPage.clickAddButton();
    await leadPage.selectLeadType('Tenant');

    // 3. Search for the contact. If not found, create contact first
    console.log(`[TC-03] Searching for contact: "${targetMobile}"...`);
    await leadPage.enterContactSearch(targetMobile);

    const suggestions = page.locator('[role="option"]');
    let contactExists = false;
    try {
      await suggestions.first().waitFor({ state: 'visible', timeout: 5000 });
      contactExists = true;
    } catch {
      console.log(`[TC-03] Contact with mobile "${targetMobile}" not found. Creating it first...`);
    }

    if (contactExists) {
      console.log(`[TC-03] Selecting existing contact suggestions matching "${targetMobile}"...`);
      await leadPage.selectContactFromSuggestions(targetMobile);
    } else {
      console.log(`[TC-03] Clicking Manage button to create new contact for "${targetMobile}"...`);
      await leadPage.clickManageButton();
      await leadPage.fillContactDetails('E2EDuplicate', 'Test', targetMobile, 'e2edup@bivocalbirds.com');
      await leadPage.saveContact();
    }

    // Read the selected contact name from input to verify in the table later
    const selectedContactText = await leadPage.contactInput.inputValue();
    const contactName = selectedContactText.split('[')[0].split('|')[0].trim();
    console.log(`[TC-03] Selected contact name for E2E validation: "${contactName}"`);

    // 4. Select Source and Save
    await leadPage.selectSource('Website');
    console.log('[TC-03] Saving Lead...');
    await leadPage.saveLead();

    // Expect lead creation to succeed (or handle duplicate block gracefully if test was run today)
    const toastText = await leadPage.getSuccessToastText();
    console.log(`[TC-03] Save lead toast: "${toastText}"`);
    
    if (await leadPage.leadModal.isVisible()) {
      console.log('[TC-03] Modal still open (likely duplicate block). Closing manually...');
      await leadPage.closeLeadButton.click();
      await expect(leadPage.leadModal).toBeHidden({ timeout: 15000 });
    }

    // 5. Reload table listing to refresh data
    console.log('[TC-04] Reloading page to verify duplicate label/tag in table row...');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Lead No', { exact: true })).toBeVisible({ timeout: 20000 });

    // 6. TC-04 Verification: Find the row for contactName and verify it displays duplicate flag/status
    console.log(`[TC-04] Finding row for contact name "${contactName}" in table...`);
    const tableContainer = page.locator('table, div.stylewrapper-sc-mpk3no-0.gPqtwa, body');
    const row = tableContainer.locator('tr').filter({ hasText: contactName }).first();
    
    // Expect the row text to contain the duplicate label/status
    const rowText = await row.textContent() || '';
    console.log(`[TC-04] Row text content: "${rowText.trim()}"`);
    expect(rowText.toLowerCase()).toContain('duplicate');
    console.log('[TC-04] Verified duplicate label/tag is present in the table row.');
  });

  // TC-06: Update Lead Call Status to "Interested" via table Call Status cell
  test('TC-06: Update lead Call Status to Interested via table', async ({ page }) => {
    // Generate a unique contact so the row can be identified unambiguously in the table
    const profile = DataGenerator.generateFakeUserProfile();
    profile.firstName = profile.firstName.replace(/[^a-zA-Z]/g, '');
    profile.lastName = profile.lastName.replace(/[^a-zA-Z]/g, '');
    const fullName = `${profile.firstName} ${profile.lastName}`;
    console.log(`[TC-06] Creating lead for contact: ${fullName}, Mobile: ${profile.phone}`);

    // Step 1: Navigate to Lead Listing
    await leadPage.navigateToLeads();

    // Step 2: Create a fresh lead with a new contact
    await leadPage.clickAddButton();
    await leadPage.selectLeadType('Tenant');
    await leadPage.clickManageButton();
    await expect(leadPage.contactModal).toBeVisible({ timeout: 10000 });
    await leadPage.fillContactDetails(profile.firstName, profile.lastName, profile.phone, profile.email);
    await leadPage.saveContact();
    await expect(leadPage.contactModal).toBeHidden({ timeout: 10000 });

    await leadPage.selectSource('Website');
    await leadPage.saveLead();

    // VP-01: Verify success toast on lead creation
    const createToast = await leadPage.getSuccessToastText();
    console.log(`[TC-06] Lead creation toast: "${createToast}"`);
    expect(createToast.toLowerCase()).toMatch(/(saved|success|created)/);

    await expect(leadPage.leadModal).toBeHidden({ timeout: 15000 });
    console.log('[TC-06] Lead created. Reloading table...');

    // Step 3: Reload the listing and wait for the table to be visible
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Lead No', { exact: true })).toBeVisible({ timeout: 20000 });

    // VP-02: Verify the new lead row is present in the table before clicking
    console.log(`[TC-06] Verifying lead row is visible for contact: "${fullName}"...`);
    const isVisible = await leadPage.isLeadVisibleInTable(profile.firstName);
    expect(isVisible).toBe(true);
    console.log('[TC-06] Lead row confirmed in table.');

    // Step 4: Click the "Call Status" cell in the row for our contact to open Update Lead modal
    console.log(`[TC-06] Clicking Call Status cell for "${fullName}"...`);
    await leadPage.clickCallStatusByContactName(fullName);

    // VP-03: Verify Update Lead modal opens
    console.log('[TC-06] Waiting for Update Lead modal...');
    await expect(leadPage.updateLeadModal).toBeVisible({ timeout: 15000 });
    const modalTitle = await leadPage.updateLeadModal.textContent() || '';
    console.log(`[TC-06] Update Lead modal opened. Title area contains: "${modalTitle.substring(0, 60)}"`);

    // Step 5: Change Call Status to "Interested"
    console.log('[TC-06] Selecting Call Status: Interested...');
    await leadPage.selectCallStatus('Interested');
    console.log('[TC-06] Call Status "Interested" selected.');

    // Business Rule: "Interested" status requires a reminder before saving.
    // Open the "New Reminder" modal, fill it, and save it first.
    console.log('[TC-06] Setting reminder via "Set Reminder" button (required for "Interested" status)...');
    await leadPage.fillReminderModal(`E2E TC-06 Reminder - Follow up with ${fullName}`);


    // Step 6: Save the Update Lead form (or handle New Requirement first if it auto-opened after saving reminder)
    console.log('[TC-06] Saving Update Lead form...');
    await leadPage.saveUpdateLead();

    // Step 6a: Handle "New Requirement" modal if open, then submit Update Lead if still open
    console.log('[TC-06] Handling New Requirement modal (required for "Interested" status)...');
    await leadPage.handleNewRequirementModal('Residential Apartment', '2 BHK');

    if (await leadPage.updateLeadModal.isVisible().catch(() => false)) {
      console.log('[TC-06] Submitting Update Lead form after New Requirement modal...');
      await leadPage.saveUpdateLead();
    }

    // Step 7: Verify the Update Lead modal closes after saving
    console.log('[TC-06] Verifying Update Lead modal is closed...');
    await expect(leadPage.updateLeadModal).toBeHidden({ timeout: 15000 });
    console.log('[TC-06] Update Lead modal closed successfully.');

    // VP-04: Verify success toast on lead update
    console.log('[TC-06] Waiting for success toast notification after updating lead...');
    const updateToast = await leadPage.getSuccessToastText();
    console.log(`[TC-06] Received toast message: "${updateToast}"`);
    expect(updateToast.toLowerCase()).toMatch(/(updated|success|saved)/);
    console.log('[TC-06] ✅ Lead updated successfully with Call Status "Interested".'); 

    // Step 8: Navigate to Deals (/deal) and verify the Interested lead converted into a Deal
    console.log('[TC-06] Navigating to /deal to verify Interested lead converted to Deal...');
    await page.goto('/deal', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Deal No', { exact: true }).or(page.getByText('Lead No', { exact: true })).first()).toBeVisible({ timeout: 20000 });

    // VP-06: Find the row by contact name in Deals table
    console.log(`[TC-06] Verifying Deal row is visible for "${fullName}"...`);
    const dealRow = page.locator('tr').filter({
      has: page.locator(`td[data-title="Name"][title="${fullName}"]`)
    });
    await expect(dealRow.first()).toBeVisible({ timeout: 15000 });
    console.log('[TC-06] ✅ Lead converted to Deal and verified in /deal table.');
  });

  // TC-07: Selecting Facebook.com as Source on Add and Update keeps lead in Leads module (/lead), not Seller Leads (/sellerLead)
  test('TC-07: Selecting Facebook.com source on Add and Update stays in Leads module', async ({ page }) => {
    const profile = DataGenerator.generateFakeUserProfile();
    profile.firstName = profile.firstName.replace(/[^a-zA-Z]/g, '');
    profile.lastName = profile.lastName.replace(/[^a-zA-Z]/g, '');
    const fullName = `${profile.firstName} ${profile.lastName}`;
    console.log(`[TC-07] Testing Facebook.com source for contact: ${fullName}, Mobile: ${profile.phone}`);

    // Step 1: Navigate to Leads module (/lead)
    await leadPage.navigateToLeads();
    await expect(page).toHaveURL(/\/lead/, { timeout: 15000 });

    // Step 2: Add Lead with Lead Type = Tenant and Source = Facebook.com
    await leadPage.clickAddButton();
    await expect(leadPage.leadModal).toBeVisible({ timeout: 10000 });
    await leadPage.selectLeadType('Tenant');

    await leadPage.clickManageButton();
    await expect(leadPage.contactModal).toBeVisible({ timeout: 10000 });
    await leadPage.fillContactDetails(profile.firstName, profile.lastName, profile.phone, profile.email);
    await leadPage.saveContact();
    await expect(leadPage.contactModal).toBeHidden({ timeout: 10000 });

    await leadPage.sourceDropdown.click();
    const sourceFilter = page.locator('#source-downshift-menu input[placeholder="Filter options"], input[placeholder="Filter options"]').first();
    if (await sourceFilter.isVisible().catch(() => false)) {
      await sourceFilter.fill('Facebook');
      await page.waitForTimeout(500);
    }
    const filteredOptions = await page.locator('#source-downshift-menu [role="option"]').allTextContents();
    console.log(`[TC-07] Filtered Facebook source options: ${filteredOptions.join(', ')}`);
    const fbAddOption = page.locator('#source-downshift-menu [role="option"]').filter({ hasText: /Facebook\.com/i }).first();
    if (await fbAddOption.isVisible().catch(() => false)) {
      await fbAddOption.click();
    } else {
      await page.locator('#source-downshift-menu [role="option"]').filter({ hasText: /Facebook/i }).first().click();
    }
    const selectedSource = (await leadPage.sourceDropdown.textContent()) || '';
    expect(selectedSource).toMatch(/Facebook/i);

    await leadPage.saveLead();
    const createToast = await leadPage.getSuccessToastText();
    console.log(`[TC-07] Add Lead toast: "${createToast}"`);
    expect(createToast.toLowerCase()).toMatch(/(saved|success|created)/);
    await expect(leadPage.leadModal).toBeHidden({ timeout: 15000 });

    // Verify still in /lead module and lead appears in Leads listing table
    await expect(page).toHaveURL(/\/lead/);
    await expect(page).not.toHaveURL(/\/sellerLead/i);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Lead No', { exact: true })).toBeVisible({ timeout: 20000 });
    const leadRow = page.locator('tr').filter({
      has: page.locator('td[data-title="Name"]').filter({ hasText: new RegExp(fullName, 'i') })
    }).first();
    await expect(leadRow).toBeVisible({ timeout: 15000 });
    console.log('[TC-07] ✅ After Add with Facebook.com, lead stayed in Leads module (/lead).');

    // Step 3: Open Update Lead modal for the same lead and update it
    await leadRow.locator('td[data-title="Call Status"]').click();
    await expect(leadPage.updateLeadModal).toBeVisible({ timeout: 15000 });

    // Verify Source in Update Lead modal (disabled in edit mode, should retain Facebook.com; if enabled, re-select Facebook.com)
    const updateSourceToggle = leadPage.updateLeadModal.locator('[id*="source"][id*="toggle"]');
    if (await updateSourceToggle.isEnabled().catch(() => false)) {
      await updateSourceToggle.click();
      const fbOption = page.locator('[id*="source"][id*="menu"] [role="option"]').filter({ hasText: 'Facebook.com' }).first();
      await fbOption.waitFor({ state: 'visible', timeout: 5000 });
      await fbOption.click();
      console.log('[TC-07] Re-selected Facebook.com in Update Lead modal.');
    } else {
      const updateSourceText = (await updateSourceToggle.textContent().catch(() => '')) || '';
      console.log(`[TC-07] Source dropdown is disabled in Update Lead modal with value: "${updateSourceText.trim()}"`);
      expect(updateSourceText).toMatch(/Facebook\.com/i);
    }

    await leadPage.selectCallStatus('Invalid Contact No.');
    await leadPage.saveUpdateLead();
    await expect(leadPage.updateLeadModal).toBeHidden({ timeout: 15000 });

    const updateToast = await leadPage.getSuccessToastText();
    console.log(`[TC-07] Update Lead toast: "${updateToast}"`);
    expect(updateToast.toLowerCase()).toMatch(/(updated|success|saved)/);

    // Verify still in /lead module and lead remains in Leads listing table after reload
    await expect(page).toHaveURL(/\/lead/);
    await expect(page).not.toHaveURL(/\/sellerLead/i);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Lead No', { exact: true })).toBeVisible({ timeout: 20000 });
    await expect(leadRow).toBeVisible({ timeout: 15000 });
    console.log('[TC-07] ✅ After Update, lead stayed in Leads module (/lead).');

    // Step 4: Verify the lead did NOT go into Seller Leads (/sellerLead)
    await page.goto('/sellerLead', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Lead No', { exact: true })).toBeVisible({ timeout: 20000 });
    const inSellerLeads = await page.locator('tr').filter({
      has: page.locator('td[data-title="Name"]').filter({ hasText: new RegExp(fullName, 'i') })
    }).count();
    expect(inSellerLeads).toBe(0);
    console.log('[TC-07] ✅ Confirmed lead is NOT in Seller Leads (/sellerLead).');
  });
});
