import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * LoginPage class encapsulates actions and elements of BVB Admin login page.
 */
export class LoginPage extends BasePage {
  private readonly usernameInput: Locator;
  private readonly passwordInput: Locator;
  private readonly loginButton: Locator;
  private readonly alertMessage: Locator;

  constructor(page: Page) {
    super(page);
    
    // Selectors found via our inspection script
    this.usernameInput = this.page.locator('input[name="username"]');
    this.passwordInput = this.page.locator('input[name="password"]');
    this.loginButton = this.page.locator('button[type="submit"]');
    
    // Toastify alert class for catching login error notifications
    this.alertMessage = this.page.locator('.Toastify__toast--error, div[role="alert"]');
  }

  /**
   * Action: Navigate to BVB Admin Login Page.
   */
  async navigate() {
    await this.navigateTo('/login');
  }

  /**
   * Action: Fill inputs and click login.
   */
  async login(username: string, password: string) {
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
    await this.loginButton.click();
  }

  /**
   * Action: Retrieve validation error message.
   */
  async getAlertText(): Promise<string> {
    await this.alertMessage.waitFor({ state: 'visible', timeout: 5000 });
    const text = await this.alertMessage.textContent();
    return text ? text.trim() : '';
  }
}
