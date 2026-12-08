import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * SecurePage represents the BVB Admin Dashboard.
 */
export class SecurePage extends BasePage {
  // Exposed as public so test assertions can verify the user/role displays correctly
  public readonly profileMenu: Locator;
  private readonly logoutButton: Locator;
  private readonly dashboardHeader: Locator;

  constructor(page: Page) {
    super(page);
    // Profile name container in the header
    this.profileMenu = this.page.locator('.profile-name, .profile-container').first();
    // Logout item inside the profile dropdown menu
    this.logoutButton = this.page.locator('text=Logout');
    // Dashboard welcome greeting (handles time-based greetings: Good Morning, Good Afternoon, Good Evening)
    this.dashboardHeader = this.page.locator('text=/Good (Morning|Afternoon|Evening)/');
  }

  /**
   * Action: Logs out from the admin dashboard by clicking the profile menu and then logout.
   */
  async logout() {
    await this.profileMenu.click();
    await this.logoutButton.waitFor({ state: 'visible', timeout: 5000 });
    await this.logoutButton.click();
  }

  /**
   * Action: Check if the dashboard greeting header is visible on the page.
   */
  async isDashboardHeaderVisible(): Promise<boolean> {
    try {
      await this.dashboardHeader.waitFor({ state: 'visible', timeout: 8000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Action: Retrieves greeting text on the dashboard.
   */
  async getGreetingText(): Promise<string> {
    await this.dashboardHeader.waitFor({ state: 'visible', timeout: 8000 });
    const text = await this.dashboardHeader.textContent();
    return text ? text.trim() : '';
  }
}
