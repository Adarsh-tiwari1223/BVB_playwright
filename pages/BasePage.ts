import { Page, Locator } from '@playwright/test';

/**
 * BasePage is the parent class for all Page Objects.
 * It contains common actions and utility wrappers that apply across all web pages.
 */
export class BasePage {
  protected readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Navigates to a specific path using the configured baseURL.
   * Uses 'domcontentloaded' to avoid timing out on slow external scripts/images.
   * @param path The URL path (e.g. '/login')
   */
  async navigateTo(path: string = '') {
    await this.page.goto(path, { waitUntil: 'domcontentloaded' });
  }

  /**
   * Helper method to wait for the page to load completely (no network requests for 500ms).
   */
  async waitForLoad() {
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Gets the page title.
   */
  async getPageTitle(): Promise<string> {
    return await this.page.title();
  }

  /**
   * Gets the current URL of the page.
   */
  async getUrl(): Promise<string> {
    return this.page.url();
  }
}
