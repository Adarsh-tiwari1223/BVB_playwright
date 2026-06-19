import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { InteriorDealPage } from '../pages/InteriorDealPage';
import { EnvConfig } from '../utils/EnvConfig';
import { ReportHelper } from '../utils/ReportHelper';
import * as path from 'path';

/**
 * E2E test suite for the BVB Admin "Interior Deal" workflow.
 */
test.describe('BVB Admin Interior Deal E2E Tests', () => {
  let loginPage: LoginPage;
  let interiorDealPage: InteriorDealPage;

  test.beforeEach(async ({ page }) => {
    // Mark test as slow, which triples the default configuration timeout
    test.slow();

    // Register console and network listeners for debugging
    page.on('console', msg => {
      if (msg.type() === 'error' || msg.type() === 'warning') {
        console.log(`[Browser Console] ${msg.type().toUpperCase()}: ${msg.text()}`);
      }
    });
    page.on('pageerror', err => console.log(`[Browser Page Error]: ${err.message}`));
    page.on('requestfailed', req => console.log(`[Network Request Failed] ${req.method()} ${req.url()} - ${req.failure()?.errorText}`));

    loginPage = new LoginPage(page);
    interiorDealPage = new InteriorDealPage(page);

    // 1. Navigate to admin login and sign in
    await loginPage.navigate();
    const adminCredentials = EnvConfig.getRoleCredentials('Admin');
    console.log(`Logging in with Admin credentials: ${adminCredentials.email}`);
    await loginPage.login(adminCredentials.email, adminCredentials.password);

    // 2. Expect redirect to dashboard
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 });
  });

  test.afterEach(async ({}, testInfo) => {
    // Save report under 'reports/interior deal/' folder
    await ReportHelper.saveTestReport(testInfo, 'interior deal');
  });

  test('should navigate to Interior Deal, select record, upload files, send message, and delete message', async ({ page }) => {
    // 1. Navigate to Interior Deal page
    console.log('Navigating to Interior Deal...');
    await interiorDealPage.navigateToInteriorDeals();

    // 2. Select the specific employee "Adarsh" from the Name column
    console.log('Selecting employee Adarsh...');
    await interiorDealPage.selectEmployeeByName('Adarsh');

    // 3. Verify the "Update Interior Deal" modal is opened
    console.log('Verifying Update Interior Deal modal header...');
    const isModalOpen = await interiorDealPage.isUpdateModalVisible();
    expect(isModalOpen).toBe(true);

    // Resolve path of sample test files
    const pdfPath = path.resolve(__dirname, '../test-data/static/assets/sample-doc.pdf');
    const pngPath = path.resolve(__dirname, '../test-data/static/assets/sample-img.png');

    // 4. Upload the PDF file (size < 2MB limit)
    console.log(`Uploading PDF file: ${pdfPath}`);
    await interiorDealPage.uploadFile(pdfPath);

    // 5. Write message and send
    const messageText = `E2E Test Message with attachment - ${Date.now()}`;
    console.log(`Writing test message: "${messageText}"`);
    await interiorDealPage.writeMessage(messageText);

    console.log('Clicking Send button...');
    await interiorDealPage.clickSend();

    // 6. Verify the message text is displayed in the chat
    const messageBubble = interiorDealPage.chatBubble.filter({ hasText: messageText });
    await expect(messageBubble).toBeVisible({ timeout: 10000 });
    
    // UX Assertion (Soft): Verify a timestamp date is displayed along with the file and msg
    const timestamp = messageBubble.locator('span, div, p').filter({ hasText: /^\d{2}\/\d{2}\/\d{4}$/ }).first();
    await expect.soft(timestamp).toBeVisible();
    console.log('Verified message is successfully posted with a timestamp.');

    // 7. Scope the delete button to this specific message row and delete it
    console.log('Deleting the posted message (scoped)...');
    await interiorDealPage.deleteMessageByText(messageText);

    // 8. Close the modal to let the state update
    console.log('Closing the modal...');
    const closeModalButton = page.getByRole('img', { name: 'Close' }).first();
    await closeModalButton.click();
    await expect(page.getByText('Update Interior Deal')).not.toBeVisible({ timeout: 8000 });

    // 9. Reopen the modal to verify database deletion has persisted
    console.log('Reopening the modal to check persistence...');
    await interiorDealPage.selectEmployeeByName('Adarsh');
    await expect(page.getByText('Update Interior Deal')).toBeVisible({ timeout: 10000 });

    // 10. Verify the message is no longer present in the chat
    const messageBubbleAfterRefresh = interiorDealPage.chatBubble.filter({ hasText: messageText });
    await expect(messageBubbleAfterRefresh).toHaveCount(0, { timeout: 10000 });
    console.log('Verified message deleted successfully.');
  });
});
