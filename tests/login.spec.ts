import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { SecurePage } from '../pages/SecurePage';
import { EnvConfig } from '../utils/EnvConfig';
import { ReportHelper } from '../utils/ReportHelper';
import { DataGenerator } from '../test-data/dynamic/dataGenerator';

/**
 * E2E login test suite for BVB Admin Staging environment.
 */
test.describe('BVB Admin Login E2E Tests', () => {
  let loginPage: LoginPage;
  let securePage: SecurePage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    securePage = new SecurePage(page);
    await loginPage.navigate();
  });

  test.afterEach(async ({}, testInfo) => {
    await ReportHelper.saveTestReport(testInfo, 'login');
  });

  // Test Case 1: Valid Login and Logout
  test('should login successfully as Admin, verify dashboard, and logout', async ({ page }) => {
    console.log(`Testing valid login with user: ${EnvConfig.USER_NAME}`);
    
    // 1. Enter valid credentials and login
    await loginPage.login(EnvConfig.USER_NAME, EnvConfig.PASSWORD);

    // 2. Verify redirect to the dashboard (with a 15s timeout to allow slow staging APIs to authenticate)
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 15000 });

    // 3. Verify the dashboard header is visible
    const isHeaderVisible = await securePage.isDashboardHeaderVisible();
    expect(isHeaderVisible).toBe(true);

    // 4. Verify greeting text contains time-of-day greeting (Good Morning / Afternoon / Evening)
    const greetingText = await securePage.getGreetingText();
    expect(greetingText).toMatch(/Good (Morning|Afternoon|Evening)/);

    // 5. Verify the profile container displays the correct role name "AD Min"
    await expect(securePage.profileMenu).toContainText('AD Min');

    // 6. Click profile menu and log out
    await securePage.logout();

    // 7. Verify redirect back to login page (either root / or /login)
    await expect(page).toHaveURL(/(\/login|\/$)/, { timeout: 10000 });
  });

  // Test Case 2: Invalid Username (User not found)
  test('should display toast error for unregistered username', async ({ page }) => {
    // Generate a unique dynamic email at runtime
    const invalidEmail = DataGenerator.generateRandomEmail('unregistered');
    console.log(`Testing invalid login with dynamic email: ${invalidEmail}`);
    
    // 1. Enter invalid email and valid password format
    await loginPage.login(invalidEmail, EnvConfig.PASSWORD);

    // 2. Verify we remain on the login page
    await expect(page).toHaveURL(/\/login/);

    // 3. Verify toast error content
    const errorText = await loginPage.getAlertText();
    expect(errorText.toLowerCase()).toContain('not found');
    expect(errorText.toLowerCase()).toContain(invalidEmail.toLowerCase());
  });

  // Test Case 3: Invalid Password for Existing User
  test('should display toast error for wrong password', async ({ page }) => {
    // 1. Enter valid username and wrong password
    await loginPage.login(EnvConfig.USER_NAME, 'wrong_password_123');

    // 2. Verify we remain on the login page
    await expect(page).toHaveURL(/\/login/);

    // 3. Verify toast error message contents ("the credentials are not correct.")
    const errorText = await loginPage.getAlertText();
    expect(errorText.toLowerCase()).toContain('credentials');
    expect(errorText.toLowerCase()).toContain('not correct');
  });
});
