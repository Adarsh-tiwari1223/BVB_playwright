import { test, expect, Locator, Page } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { SellerPage } from '../pages/SellerPage';
import { EnvConfig } from '../utils/EnvConfig';
import { DataGenerator } from '../test-data/dynamic/dataGenerator';
import { ReportHelper } from '../utils/ReportHelper';

const CLIENT_URL = 'https://stg.bivocalbirds.com/studio-apartment';

function generateUniqueLead() {
  const profile = DataGenerator.generateFakeUserProfile();
  const firstName = profile.firstName.replace(/[^a-zA-Z]/g, '') || 'Studio';
  const lastName = profile.lastName.replace(/[^a-zA-Z]/g, '') || 'Tester';
  const fullName = `${firstName} ${lastName}`;
  const mobile = /^[6-9]\d{9}$/.test(profile.phone)
    ? profile.phone
    : `98${Math.floor(10000000 + Math.random() * 89999999)}`;
  return { fullName, mobile };
}

async function submitCallbackForm(
  page: Page,
  form: Locator,
  data: { name: string; phone: string; propertyTypeValue: string; minBudgetValue: string }
) {
  await form.locator('#name').fill(data.name);
  await form.locator('#phone').fill(data.phone);
  await form.locator('#propertyType').selectOption(data.propertyTypeValue);
  await form.locator('#minBudget').selectOption(data.minBudgetValue);
  await form.locator('#consent').check();

  const submitBtn = form.locator('button[type="submit"]');
  const [apiResponse] = await Promise.all([
    page
      .waitForResponse(
        res => res.request().method() === 'POST' && res.url().includes('SellerLead'),
        { timeout: 20000 }
      )
      .catch(() => null),
    submitBtn.click(),
  ]);

  let responseBody = '';
  if (apiResponse) {
    const reqBody = apiResponse.request().postData() || '';
    responseBody = await apiResponse.text().catch(() => '');
    console.log(`[StudioLead] API POST ${apiResponse.url()} -> ${apiResponse.status()} | req=${reqBody} | res=${responseBody}`);
  }

  // Wait briefly for disclaimer status update / toast
  await page.waitForTimeout(1000);
  const statusText = ((await form.locator('p.disclaimer[role="status"]').textContent({ timeout: 3000 }).catch(() => '')) || '').trim();
  console.log(`[StudioLead] Submitted "${data.name}" (${data.phone}) -> status: "${statusText}"`);
  return { apiStatus: apiResponse?.status() ?? null, responseBody, statusText };
}

async function registerCallbackPopupDismissHandler(page: Page) {
  const popupCloseBtn = page.locator('.modal.show .callback-modal button.btn-close[aria-label="Close"]');
  await page.addLocatorHandler(popupCloseBtn, async () => {
    console.log('[StudioLead] Auto callback popup detected — clicking cross (btn-close) button.');
    await popupCloseBtn.click({ force: true });
    await page.locator('.modal.show').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
  });
}

async function dismissCallbackPopupIfOpen(page: Page) {
  const openModal = page.locator('.modal.show .callback-modal');
  try {
    await openModal.waitFor({ state: 'visible', timeout: 5000 });
    console.log('[StudioLead] Closing open callback popup via cross button.');
    await openModal.locator('button.btn-close[aria-label="Close"]').click();
    await openModal.waitFor({ state: 'hidden', timeout: 5000 });
  } catch {
    // Popup did not appear within 5s
  }
}

async function loginAndGoToSellerLeads(page: Page) {
  const loginPage = new LoginPage(page);
  const sellerPage = new SellerPage(page);
  await loginPage.navigate();
  const adminCreds = EnvConfig.getRoleCredentials('Admin');
  await loginPage.login(adminCreds.email, adminCreds.password);
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 25000 });
  await sellerPage.navigateToSection('/sellerLead');
  await expect(page.getByText('Lead No', { exact: true })).toBeVisible({ timeout: 20000 });
  await page.locator('td[data-title="Lead No"]').first().waitFor({ state: 'visible', timeout: 25000 });
}

test.describe('Studio Apartment Client Page & Seller Leads All Scenarios', () => {
  test.afterEach(async ({}, testInfo) => {
    await ReportHelper.saveTestReport(testInfo, 'studio-apartment-lead');
  });

  test('SC-01: Form validation blocks empty, invalid phone, short name, and unchecked consent', async ({ page }) => {
    await registerCallbackPopupDismissHandler(page);
    await page.goto(CLIENT_URL, { waitUntil: 'domcontentloaded' });
    await dismissCallbackPopupIfOpen(page);
    const form = page.locator('#enquire form#leadForm');
    await expect(form).toBeVisible({ timeout: 20000 });

    // 1. Empty form should fail HTML5 validation
    expect(await form.evaluate((f: HTMLFormElement) => f.checkValidity())).toBe(false);

    // 2. Short name (< 2 chars)
    await form.locator('#name').fill('A');
    await form.locator('#phone').fill('9876543210');
    await form.locator('#propertyType').selectOption('4');
    await form.locator('#consent').check();
    expect(await form.locator('#name').evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(false);

    // 3. Invalid phone numbers (starts with 1, and < 10 digits)
    await form.locator('#name').fill('Valid Name');
    await form.locator('#phone').fill('1234567890');
    expect(await form.locator('#phone').evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(false);
    await form.locator('#phone').fill('98765');
    expect(await form.locator('#phone').evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(false);

    // 4. Unchecked consent with valid fields
    await form.locator('#phone').fill('9876543210');
    await form.locator('#consent').uncheck();
    expect(await form.locator('#consent').evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(false);
    expect(await form.evaluate((f: HTMLFormElement) => f.checkValidity())).toBe(false);

    // 5. Missing propertyType
    await form.locator('#consent').check();
    await form.locator('#propertyType').evaluate((s: HTMLSelectElement) => { s.value = ''; });
    expect(await form.locator('#propertyType').evaluate((el: HTMLSelectElement) => el.validity.valid)).toBe(false);
    console.log('[SC-01] ✅ All client-side validation checks passed.');
  });

  test('SC-02: ROI Calculator, Studio Gallery carousel, and FAQ accordions work correctly', async ({ page }) => {
    await registerCallbackPopupDismissHandler(page);
    await page.goto(CLIENT_URL, { waitUntil: 'domcontentloaded' });
    await dismissCallbackPopupIfOpen(page);

    // 1. ROI Calculator
    const calc = page.locator('#calculator section.roi-calculator');
    await calc.scrollIntoViewIfNeeded();
    await calc.locator('#price').fill('4000000');
    await calc.locator('#rent').fill('20000');
    await calc.locator('#costs').fill('40000');
    await calc.locator('#growth').fill('10');
    await calc.locator('#years').selectOption('5');
    await calc.getByRole('button', { name: 'UPDATE ESTIMATE' }).click();

    const resultsText = ((await calc.locator('.resultbox .results').textContent()) || '').replace(/\s+/g, ' ');
    console.log(`[SC-02] ROI Calculator results: ${resultsText}`);
    expect(resultsText).toContain('6.00%');
    expect(resultsText).toContain('5.00%');
    expect(resultsText).toContain('2,40,000');
    expect(resultsText).toContain('2,00,000');

    // 2. Gallery Carousel
    const gallery = page.locator('#gallery');
    await gallery.scrollIntoViewIfNeeded();
    await expect(gallery.locator('.gallery-count')).toHaveText('01 / 04');
    await gallery.getByRole('button', { name: 'Next slide' }).click();
    await expect(gallery.locator('.gallery-count')).toHaveText('02 / 04');
    await gallery.getByRole('button', { name: 'Previous slide' }).click();
    await expect(gallery.locator('.gallery-count')).toHaveText('01 / 04');

    // 3. FAQ Accordions
    const firstFaq = page.locator('#faq details').first();
    await firstFaq.scrollIntoViewIfNeeded();
    await firstFaq.locator('summary').click();
    await expect(firstFaq).toHaveAttribute('open', '');
    console.log('[SC-02] ✅ ROI Calculator, Gallery Carousel, and FAQ Accordions verified.');
  });

  test('SC-03: Auto-popup modal submits lead -> /sellerLead, and CTA buttons scroll to #enquire', async ({ page }) => {
    test.slow();
    const { fullName, mobile } = generateUniqueLead();

    await page.goto(CLIENT_URL, { waitUntil: 'domcontentloaded' });

    // 1. Wait for auto-popup callback modal and submit lead via modal form
    const openModal = page.locator('.modal.show .callback-modal');
    await expect(openModal).toBeVisible({ timeout: 10000 });
    const modalForm = openModal.locator('form#leadForm');
    await expect(modalForm).toBeVisible({ timeout: 10000 });

    const res = await submitCallbackForm(page, modalForm, {
      name: fullName,
      phone: mobile,
      propertyTypeValue: '1', // Office Spaces
      minBudgetValue: '10000000', // Above ₹1 crore
    });
    if (res.apiStatus !== null) {
      expect(res.apiStatus).toBeLessThan(400);
    }

    // Close modal via cross button if still open after submission
    if (await openModal.isVisible().catch(() => false)) {
      await openModal.locator('button.btn-close[aria-label="Close"]').click();
      await expect(openModal).toBeHidden({ timeout: 5000 });
      console.log('[SC-03] ✅ Closed callback modal via cross button.');
    }

    // 2. Verify GET INVESTMENT GUIDE and SPEAK TO AN ADVISOR scroll to #enquire form
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('button', { name: 'GET INVESTMENT GUIDE' }).click();
    await expect(page.locator('#enquire form#leadForm')).toBeInViewport({ timeout: 5000 });

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('button', { name: 'SPEAK TO AN ADVISOR' }).click();
    await expect(page.locator('#enquire form#leadForm')).toBeInViewport({ timeout: 5000 });

    // 3. Verify submitted modal lead appears on /sellerLead
    await loginAndGoToSellerLeads(page);
    const row = page.locator('tr').filter({ hasText: new RegExp(`${fullName}|${mobile}`, 'i') }).first();
    await expect(row).toBeVisible({ timeout: 20000 });
    const rowText = ((await row.textContent()) || '').replace(/\s+/g, ' ').trim();
    console.log(`[SC-03] ✅ Modal lead in /sellerLead: ${rowText}`);
    expect(rowText).toMatch(/Office Space/i);
  });

  test('SC-04: All Property Types & Budget options submit from inline form and appear on /sellerLead', async ({ page }) => {
    test.slow();

    const cases = [
      { label: 'Retail Shops', propertyTypeValue: '2', minBudgetValue: '5000000', expectedPropRegex: /Retail/i },
      { label: 'Food Court', propertyTypeValue: '3', minBudgetValue: '0', expectedPropRegex: /Food Court/i },
      { label: 'Studio Apartment (Prefer to discuss)', propertyTypeValue: '4', minBudgetValue: '', expectedPropRegex: /Studio Apartment/i },
    ];

    const submitted: Array<{ fullName: string; mobile: string; label: string; expectedPropRegex: RegExp }> = [];

    await registerCallbackPopupDismissHandler(page);
    await page.goto(CLIENT_URL, { waitUntil: 'domcontentloaded' });
    await dismissCallbackPopupIfOpen(page);
    const form = page.locator('#enquire form#leadForm');
    await expect(form).toBeVisible({ timeout: 20000 });

    for (const c of cases) {
      const { fullName, mobile } = generateUniqueLead();
      const res = await submitCallbackForm(page, form, {
        name: fullName,
        phone: mobile,
        propertyTypeValue: c.propertyTypeValue,
        minBudgetValue: c.minBudgetValue,
      });
      if (res.apiStatus !== null) {
        expect(res.apiStatus).toBeLessThan(400);
      }
      submitted.push({ fullName, mobile, label: c.label, expectedPropRegex: c.expectedPropRegex });
    }

    await loginAndGoToSellerLeads(page);

    for (const item of submitted) {
      const row = page.locator('tr').filter({ hasText: new RegExp(`${item.fullName}|${item.mobile}`, 'i') }).first();
      if (!(await row.isVisible().catch(() => false))) {
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.locator('td[data-title="Lead No"]').first().waitFor({ state: 'visible', timeout: 25000 });
      }
      await expect(row).toBeVisible({ timeout: 25000 });
      const rowText = ((await row.textContent()) || '').replace(/\s+/g, ' ').trim();
      console.log(`[SC-04] Verified ${item.label} in /sellerLead: ${rowText}`);
      expect.soft(rowText, `Property type mismatch for "${item.label}"`).toMatch(item.expectedPropRegex);
    }
  });

  test('SC-05: Duplicate mobile submission from /studio-apartment is handled cleanly on client & /sellerLead', async ({ page }) => {
    test.slow();
    const { fullName, mobile } = generateUniqueLead();

    await registerCallbackPopupDismissHandler(page);
    await page.goto(CLIENT_URL, { waitUntil: 'domcontentloaded' });
    await dismissCallbackPopupIfOpen(page);
    const form = page.locator('#enquire form#leadForm');
    await expect(form).toBeVisible({ timeout: 20000 });

    // First submission
    const firstRes = await submitCallbackForm(page, form, {
      name: fullName,
      phone: mobile,
      propertyTypeValue: '4',
      minBudgetValue: '2500000',
    });
    console.log(`[SC-05] First submit API status: ${firstRes.apiStatus}, msg: "${firstRes.statusText}"`);

    // Second submission with same mobile
    const secondRes = await submitCallbackForm(page, form, {
      name: `${fullName} Dup`,
      phone: mobile,
      propertyTypeValue: '4',
      minBudgetValue: '2500000',
    });
    console.log(`[SC-05] Duplicate submit API status: ${secondRes.apiStatus}, msg: "${secondRes.statusText}"`);

    await loginAndGoToSellerLeads(page);
    const matchingRows = page.locator('tr').filter({ hasText: new RegExp(fullName, 'i') });
    await expect(matchingRows.first()).toBeVisible({ timeout: 25000 });
    const count = await matchingRows.count();
    console.log(`[SC-05] Matching rows in /sellerLead for "${fullName}": ${count}`);
    expect(count).toBe(1);
    for (let i = 0; i < count; i++) {
      console.log(`[SC-05] Row ${i + 1}: ${((await matchingRows.nth(i).textContent()) || '').replace(/\s+/g, ' ').trim()}`);
    }
  });
});
