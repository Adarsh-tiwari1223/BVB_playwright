import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { InteriorDealPage } from '../pages/InteriorDealPage';
import { EnvConfig } from '../utils/EnvConfig';
import { ReportHelper } from '../utils/ReportHelper';
import * as path from 'path';
import * as fs from 'fs';

/**
 * E2E test suite for the BVB Admin "Interior Deal" workflow.
 */
test.describe('BVB Admin Interior Deal E2E Tests', () => {
  let loginPage: LoginPage;
  let interiorDealPage: InteriorDealPage;

  test.beforeEach(async ({ page }) => {
    // Mark test as slow, which triples the default configuration timeout
    test.slow();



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

  // Parameterized BVA tests for Documents/Images (3MB Limit) and Videos (10MB Limit)
  const bvaCases = [
    { tc: 'BVA-001', sizeMb: 2.99, sizeBytes: Math.round(2.99 * 1024 * 1024), ext: '.pdf', expected: 'Upload Success' },
    { tc: 'BVA-002', sizeMb: 3.00, sizeBytes: 3 * 1024 * 1024, ext: '.pdf', expected: 'Upload Success' },
    { tc: 'BVA-003', sizeMb: 3.01, sizeBytes: Math.round(3.01 * 1024 * 1024), ext: '.pdf', expected: 'Validation Error' },
    { tc: 'BVA-004', sizeMb: 0, sizeBytes: 0, ext: '.pdf', expected: 'Validation Error' },
    { tc: 'BVA-005', sizeMb: 0.001, sizeBytes: 1024, ext: '.pdf', expected: 'Upload Success' },
    { tc: 'BVA-006', sizeMb: 9.99, sizeBytes: Math.round(9.99 * 1024 * 1024), ext: '.mp4', expected: 'Upload Success' },
    { tc: 'BVA-007', sizeMb: 10.00, sizeBytes: 10 * 1024 * 1024, ext: '.mp4', expected: 'Upload Success' },
    { tc: 'BVA-008', sizeMb: 10.01, sizeBytes: Math.round(10.01 * 1024 * 1024), ext: '.mp4', expected: 'Validation Error' },
    { tc: 'BVA-009', sizeMb: 0, sizeBytes: 0, ext: '.mp4', expected: 'Validation Error' }
  ];

  for (const { tc, sizeMb, sizeBytes, ext, expected } of bvaCases) {
    test(`BVA file upload test - ${tc}: ${sizeMb} MB/KB ${ext} - should result in ${expected}`, async ({ page }) => {
      // 1. Generate the dummy file dynamically
      const tempDir = path.resolve(__dirname, '../test-data/dynamic/temp');
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }
      const fileLabel = sizeMb >= 1 ? `${sizeMb}mb` : (sizeMb === 0 ? '0kb' : '1kb');
      const filePath = path.join(tempDir, `${fileLabel}-file${ext}`);
      fs.writeFileSync(filePath, Buffer.alloc(sizeBytes));

      try {
        // 2. Navigate to Interior Deal page
        console.log(`[${tc}] Navigating to Interior Deal...`);
        await interiorDealPage.navigateToInteriorDeals();

        // 3. Select employee Adarsh
        console.log(`[${tc}] Selecting employee Adarsh...`);
        await interiorDealPage.selectEmployeeByName('Adarsh');

        // 4. Verify Update Interior Deal modal is open
        const isModalOpen = await interiorDealPage.isUpdateModalVisible();
        expect(isModalOpen).toBe(true);

        let validationErrorOccurred = false;
        let alertMessage = '';

        // Register dialog listener in case of browser native alert
        page.on('dialog', async dialog => {
          validationErrorOccurred = true;
          alertMessage = dialog.message();
          console.log(`[${tc}] [Dialog Alert]: ${alertMessage}`);
          await dialog.dismiss();
        });

        // 5. Upload the file
        console.log(`[${tc}] Uploading file: ${filePath} (${sizeBytes} bytes)`);
        await interiorDealPage.uploadFile(filePath);

        // 6. Write message
        const messageText = `testing file upload with ${fileLabel} ${ext.replace('.', '')} - ${Date.now()}`;
        console.log(`[${tc}] Writing test message: "${messageText}"`);
        await interiorDealPage.writeMessage(messageText);

        // Wait for the Send button to be enabled (upload complete or ready)
        console.log(`[${tc}] Waiting for Send button to be enabled...`);
        await expect(interiorDealPage.sendButton).toBeEnabled({ timeout: 60000 }).catch(e => {
          console.log(`[${tc}] Send button not enabled: ${e.message}`);
        });

        // 7. Click Send
        console.log(`[${tc}] Clicking Send button...`);
        await interiorDealPage.clickSend();

        // Check if the validation error div becomes visible after clicking Send
        const errorDiv = page.locator('div').filter({ hasText: /must be less than/i }).first();
        const errorVisible = await errorDiv.isVisible({ timeout: 5000 }).catch(() => false);
        if (errorVisible) {
          validationErrorOccurred = true;
          alertMessage = (await errorDiv.textContent()) || '';
          console.log(`[${tc}] [Validation Error]: ${alertMessage}`);
        } else {
          // If no error is visible, verify the message was successfully posted
          const latestBubble = page.locator('div.bubble').last();
          let isPosted = false;
          try {
            await expect(latestBubble).toContainText(messageText, { timeout: 20000 });
            isPosted = true;
          } catch (e) {
            console.log(`[${tc}] Message check failed: ${e}`);
          }

          if (!isPosted) {
            validationErrorOccurred = true;
            console.log(`[${tc}] Message was not posted to the chat.`);
          } else {
            console.log(`[${tc}] Message posted successfully. Cleaning up...`);
            await interiorDealPage.deleteMessageByText(messageText).catch(() => {});
          }
        }

        // 8. Assert expectations
        if (expected === 'Validation Error') {
          expect(validationErrorOccurred).toBe(true);
          console.log(`[${tc}] Successfully verified that validation error occurred.`);
        } else {
          expect(validationErrorOccurred).toBe(false);
          console.log(`[${tc}] Successfully verified upload success.`);
        }

      } finally {
        // 9. Clean up local test file
        if (fs.existsSync(filePath)) {
          try {
            fs.unlinkSync(filePath);
          } catch (unlinkErr) {
            console.log(`[${tc}] Non-fatal error deleting temp file: ${unlinkErr}`);
          }
        }
        // Ensure modal is closed
        const closeModalButton = page.getByRole('img', { name: 'Close' }).first();
        if (await closeModalButton.isVisible().catch(() => false)) {
          await closeModalButton.click();
          await page.waitForTimeout(1000);
        }
      }
    });
  }
});


