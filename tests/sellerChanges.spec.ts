import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { SellerPage } from '../pages/SellerPage';
import { EnvConfig } from '../utils/EnvConfig';
import { ReportHelper } from '../utils/ReportHelper';

test.describe('BVB Seller Requirements & Bug Verification', () => {
  let loginPage: LoginPage;
  let sellerPage: SellerPage;

  test.beforeEach(async ({ page }) => {
    test.slow();
    loginPage = new LoginPage(page);
    sellerPage = new SellerPage(page);

    await loginPage.navigate();
    const adminCreds = EnvConfig.getRoleCredentials('Admin');
    await loginPage.login(adminCreds.email, adminCreds.password);
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 25000 });
  });

  test.afterEach(async ({}, testInfo) => {
    await ReportHelper.saveTestReport(testInfo, 'seller-changes');
  });

  // Page 1: Seller Visits -> New Entry modal should have RM instead of CPRM
  test('TC-01: Seller Visits New Entry modal should show RM instead of CPRM', async () => {
    await sellerPage.navigateToSection('/seller-visit');
    await sellerPage.openAddModal();

    const labels = await sellerPage.getModalLabels();
    console.log('[TC-01] New Entry modal labels:', labels);

    const hasCprmField = (await sellerPage.activeModal.locator('#cprmId').count()) > 0 ||
      labels.some(l => /\bCPRM\b/i.test(l));
    const hasRmField = labels.some(l => /^RM$/i.test(l) || /\bRM\b/i.test(l) && !/\bCPRM\b/i.test(l));

    expect(hasCprmField, 'CPRM field should be removed from New Entry modal').toBe(false);
    expect(hasRmField, 'RM field should be present in New Entry modal').toBe(true);
  });

  // Page 2: Seller Deal -> New Seller Deal -> Property Type should include Studio Apartment
  test('TC-02: New Seller Deal Property Type should include Studio Apartment option', async () => {
    await sellerPage.navigateToSection('/sellerDeal');
    await sellerPage.openAddModal();

    await sellerPage.selectSellerLeadType('Fresh Commercial Buyer');
    const propertyTypeOptions = await sellerPage.getDropdownOptions(
      sellerPage.propertyTypeToggle,
      '#propertyType-downshift-menu'
    );
    console.log('[TC-02] New Seller Deal Property Type options:', propertyTypeOptions);

    expect(
      propertyTypeOptions.some(opt => /Studio Apartment/i.test(opt)),
      `Expected "Studio Apartment" in Property Type options, found: ${propertyTypeOptions.join(', ')}`
    ).toBe(true);
  });

  // Page 3: Seller Leads -> New Seller Lead -> Selecting Studio Apartment should show Studio Type (Lockable / Unlockable)
  test('TC-03: New Seller Lead should show Studio Type dropdown (Lockable, Unlockable) for Studio Apartment', async ({ page }) => {
    await sellerPage.navigateToSection('/sellerLead');
    await sellerPage.openAddModal();

    await sellerPage.selectSellerLeadType('Fresh Commercial Buyer');
    const propertyTypeOptions = await sellerPage.getDropdownOptions(
      sellerPage.propertyTypeToggle,
      '#propertyType-downshift-menu'
    );
    console.log('[TC-03] New Seller Lead Property Type options:', propertyTypeOptions);

    const studioOption = page
      .locator('#propertyType-downshift-menu [role="option"]')
      .filter({ hasText: /Studio Apartment/i })
      .first();
    await expect(
      studioOption,
      `Expected "Studio Apartment" option in New Seller Lead Property Type. Found: ${propertyTypeOptions.join(', ')}`
    ).toBeVisible({ timeout: 5000 });

    await studioOption.click();

    const studioTypeToggle = sellerPage.activeModal.locator('[id*="studioType" i][id*="toggle"]');
    await expect(studioTypeToggle, 'Studio Type dropdown should appear after selecting Studio Apartment').toBeVisible({ timeout: 5000 });

    await studioTypeToggle.click();
    const studioTypeOptions = (await page.locator('[id*="studioType" i][id*="menu"] [role="option"]').allInnerTexts()).map(t => t.trim());
    console.log('[TC-03] Studio Type options:', studioTypeOptions);

    expect(studioTypeOptions.some(o => /^Lockable$/i.test(o))).toBe(true);
    expect(studioTypeOptions.some(o => /^Unlockable$/i.test(o))).toBe(true);
  });

  // Page 4: Seller Leads -> New Seller Lead -> Usability and area/other fields should not be required on submit for Not Interested / No Response / Call Later
  test('TC-04: New Seller Lead should save without Usability or area fields for Not Interested / Call Later (and block Interested)', async ({ page }) => {
    const statusesToVerify = ['Not Interested', 'Call Later'];

    for (const status of statusesToVerify) {
      let submittedPayload: any = null;

      await page.unrouteAll().catch(() => {});
      await page.route('**/sellerlead**', async route => {
        if (route.request().method() === 'POST') {
          submittedPayload = route.request().postDataJSON();
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ isSuccess: true, data: {} })
          });
          return;
        }
        await route.continue();
      });

      await sellerPage.navigateToSection('/sellerLead');
      await sellerPage.openAddModal();

      await sellerPage.selectSellerLeadType('Fresh Commercial Buyer');
      await sellerPage.selectFirstContact('a');
      await sellerPage.selectDropdownOption(
        sellerPage.activeModal.locator('#source-downshift-toggle-button'),
        '#source-downshift-menu',
        'Website'
      );
      await sellerPage.selectDropdownOption(
        sellerPage.callStatusToggle,
        '#callStatus-downshift-menu',
        status
      );
      await sellerPage.activeModal.locator('textarea[name="comment"]').fill(`TC-04 check for ${status}`);

      if (status === 'Call Later') {
        await sellerPage.setReminderInModal('Follow up call later');
      }

      // Leave Usability, Property Type, Property Status, Min/Max Area empty and click Save
      await sellerPage.saveButton.click();
      await page.waitForTimeout(1000);

      console.log(`[TC-04] Status="${status}" -> submittedPayload:`, submittedPayload);
      expect(
        submittedPayload,
        `Expected New Seller Lead with Call Status "${status}" to submit without Usability, Property Type, Property Status, or Area`
      ).not.toBeNull();
    }

    // Negative check: "Interested" MUST block submission when Usability/Area/Property fields are empty
    let interestedSubmitted = false;
    await page.unrouteAll().catch(() => {});
    await page.route('**/sellerlead**', async route => {
      if (route.request().method() === 'POST') {
        interestedSubmitted = true;
        await route.abort();
        return;
      }
      await route.continue();
    });

    await sellerPage.navigateToSection('/sellerLead');
    await sellerPage.openAddModal();
    await sellerPage.selectSellerLeadType('Fresh Commercial Buyer');
    await sellerPage.selectFirstContact('a');
    await sellerPage.selectDropdownOption(
      sellerPage.activeModal.locator('#source-downshift-toggle-button'),
      '#source-downshift-menu',
      'Website'
    );
    await sellerPage.selectDropdownOption(
      sellerPage.callStatusToggle,
      '#callStatus-downshift-menu',
      'Interested'
    );
    await sellerPage.activeModal.locator('textarea[name="comment"]').fill('TC-04 negative check for Interested');
    await sellerPage.saveButton.click();
    await page.waitForTimeout(1000);

    console.log(`[TC-04] Status="Interested" without Usability/Area -> submitted: ${interestedSubmitted}`);
    expect(interestedSubmitted, 'Interested status should NOT submit without required Usability/Property/Area fields').toBe(false);
  });

  // Page 4 Additional point 1: 99acres leads in Seller Lead section must not be assigned to Rental Team
  test('TC-05: Seller Leads from 99acres should not be assigned to Rental Team', async ({ page, context }) => {
    let authHeader = '';
    page.on('request', req => {
      if (req.url().includes('bvp-api') && req.headers()['authorization']) {
        authHeader = req.headers()['authorization'];
      }
    });

    await sellerPage.navigateToSection('/sellerLead');
    await page.waitForTimeout(2000);

    const headers: Record<string, string> = authHeader ? { Authorization: authHeader } : {};
    // Source = 8 corresponds to "99Acres.com" in Seller Leads
    const filter = encodeURIComponent(JSON.stringify({
      skip: 0,
      limit: 50,
      where: { and: [{ isDeal: false }, { source: 8 }] },
      order: ['createdAt DESC'],
      include: [{ relation: 'assignee' }]
    }));

    const apiRes = await context.request.get(
      `https://bvp-api-34j3.onrender.com/sellerlead/custom-filter?filter=${filter}&extraFilters=%7B%7D`,
      { headers }
    );
    expect(apiRes.status()).toBe(200);
    const body = await apiRes.json();
    const leads99 = Array.isArray(body?.data) ? body.data : [];

    console.log(`[TC-05] Found ${leads99.length} Seller Leads with source=8 (99Acres.com).`);
    expect(leads99.length, 'Expected at least one 99Acres.com Seller Lead to verify assignment').toBeGreaterThan(0);

    const assignedSummary = leads99.map((l: any) => ({
      leadNo: l.leadNo,
      assignedTo: l.assignee?.fullName || `${l.assignee?.firstName || ''} ${l.assignee?.lastName || ''}`.trim() || 'Unassigned',
      createdAt: l.createdAt
    }));
    console.log('[TC-05] 99Acres.com lead assignments (sample 10):', JSON.stringify(assignedSummary.slice(0, 10), null, 2));

    // Also verify the latest 99Acres.com lead in the UI table
    const latestLeadNo = String(leads99[0].leadNo);
    await sellerPage.searchSellerLeadByNo(latestLeadNo);
    const uiSource = await page.locator('tbody tr').first().locator('td[data-title="Source"]').textContent();
    const uiOwnedBy = await page.locator('tbody tr').first().locator('td[data-title="Owned By"]').textContent();
    console.log(`[TC-05] UI row for Lead ${latestLeadNo}: Source="${uiSource?.trim()}", Owned By="${uiOwnedBy?.trim()}"`);
    expect(uiSource?.trim()).toBe('99Acres.com');

    const rentalAssigned = assignedSummary.filter((l: any) => /rental\s*team/i.test(l.assignedTo));
    expect(
      rentalAssigned,
      `Found 99Acres.com leads assigned to Rental Team: ${JSON.stringify(rentalAssigned)}`
    ).toHaveLength(0);
  });
});
