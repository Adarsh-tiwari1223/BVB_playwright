import { Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { logger } from '../utils/Logger';

/**
 * SellerPage encapsulates interactions with Seller Visits (/seller-visit),
 * Seller Deals (/sellerDeal), and Seller Leads (/sellerLead).
 */
export class SellerPage extends BasePage {
  public readonly addButton: Locator;
  public readonly activeModal: Locator;
  public readonly leadTypeToggle: Locator;
  public readonly propertyTypeToggle: Locator;
  public readonly callStatusToggle: Locator;
  public readonly saveButton: Locator;

  constructor(page: Page) {
    super(page);
    this.addButton = this.page.locator('button.btn.primary, button').filter({ hasText: /Add/i }).first();
    this.activeModal = this.page.locator('.ReactModal__Content').last();
    this.leadTypeToggle = this.activeModal.locator('#sellerLeadType-downshift-toggle-button');
    this.propertyTypeToggle = this.activeModal.locator('#propertyType-downshift-toggle-button');
    this.callStatusToggle = this.activeModal.locator('#callStatus-downshift-toggle-button');
    this.saveButton = this.activeModal.getByRole('button', { name: 'Save', exact: true });
  }

  /**
   * Navigates to a seller module route and waits for the Add button.
   */
  async navigateToSection(route: '/seller-visit' | '/sellerDeal' | '/sellerLead') {
    await this.navigateTo(route);
    await this.addButton.waitFor({ state: 'visible', timeout: 30000 });
  }

  /**
   * Opens the Add modal on the current seller page.
   */
  async openAddModal() {
    await this.addButton.waitFor({ state: 'visible', timeout: 15000 });
    await this.addButton.click();
    await this.activeModal.waitFor({ state: 'visible', timeout: 15000 });
  }

  /**
   * Returns all label texts inside the currently open modal.
   */
  async getModalLabels(): Promise<string[]> {
    const raw = await this.activeModal.locator('label').allInnerTexts();
    return raw.map(t => t.replace(/\s+/g, ' ').trim()).filter(Boolean);
  }

  /**
   * Selects an option from a Downshift dropdown inside the active modal.
   */
  async selectDropdownOption(toggleLocator: Locator, menuSelector: string, optionText: string): Promise<string[]> {
    await toggleLocator.waitFor({ state: 'visible', timeout: 10000 });
    await toggleLocator.click();
    const menuOptions = this.page.locator(`${menuSelector} [role="option"]`);
    await menuOptions.first().waitFor({ state: 'visible', timeout: 8000 });
    const allOptions = (await menuOptions.allInnerTexts()).map(t => t.trim());

    const target = menuOptions.filter({ hasText: new RegExp(`^${optionText}$`, 'i') }).first();
    if (await target.isVisible().catch(() => false)) {
      await target.click();
    } else {
      logger.warn(`Option "${optionText}" not found in ${menuSelector}. Available: ${allOptions.join(', ')}`);
    }
    return allOptions;
  }

  /**
   * Opens a Downshift dropdown and returns its visible option texts without selecting.
   */
  async getDropdownOptions(toggleLocator: Locator, menuSelector: string): Promise<string[]> {
    await toggleLocator.waitFor({ state: 'visible', timeout: 10000 });
    await toggleLocator.click();
    const menuOptions = this.page.locator(`${menuSelector} [role="option"]`);
    await menuOptions.first().waitFor({ state: 'visible', timeout: 8000 });
    return (await menuOptions.allInnerTexts()).map(t => t.trim());
  }

  /**
   * Selects Lead Type inside New Seller Deal / New Seller Lead modal.
   */
  async selectSellerLeadType(leadType: string): Promise<string[]> {
    return this.selectDropdownOption(this.leadTypeToggle, '#sellerLeadType-downshift-menu', leadType);
  }

  /**
   * Checks whether a field label inside the active modal currently has the `required` attribute.
   */
  async isFieldRequired(labelName: string): Promise<boolean> {
    const escaped = labelName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const labelTextEl = this.activeModal
      .locator('[class*="LabelText"]')
      .filter({ hasText: new RegExp(`^\\s*${escaped}\\s*$`, 'i') })
      .first();
    await labelTextEl.waitFor({ state: 'visible', timeout: 8000 });
    return labelTextEl.evaluate(el => el.hasAttribute('required'));
  }

  /**
   * Filters Seller Leads table by Lead No and reads row details.
   */
  async searchSellerLeadByNo(leadNo: string) {
    const leadNoInput = this.page.locator('input[name="leadNo"]');
    await leadNoInput.waitFor({ state: 'visible', timeout: 15000 });
    await leadNoInput.fill(leadNo);
    await leadNoInput.press('Enter');
    await this.page.waitForTimeout(2000);
  }

  /**
   * Selects the first matching contact in the Contact search autocomplete inside the active modal.
   */
  async selectFirstContact(searchQuery: string = 'a') {
    const contactInput = this.activeModal.locator('input#contactId');
    await contactInput.waitFor({ state: 'visible', timeout: 10000 });
    await contactInput.fill('');
    await contactInput.pressSequentially(searchQuery, { delay: 100 });
    const firstOption = this.page.locator('[role="option"]').first();
    await firstOption.waitFor({ state: 'visible', timeout: 15000 });
    await firstOption.click();
  }

  /**
   * Sets a reminder via the "Set Reminder" button in the active modal.
   */
  async setReminderInModal(message: string) {
    const setReminderBtn = this.activeModal.getByRole('button', { name: 'Set Reminder' });
    await setReminderBtn.waitFor({ state: 'visible', timeout: 10000 });
    await setReminderBtn.click();

    const reminderModal = this.page.locator('.ReactModal__Content').filter({ hasText: 'New Reminder' });
    await reminderModal.waitFor({ state: 'visible', timeout: 10000 });
    await this.page.getByLabel('Message').fill(message);
    await reminderModal.locator('button[type="submit"]').click();
    await reminderModal.waitFor({ state: 'hidden', timeout: 15000 });
  }
}
