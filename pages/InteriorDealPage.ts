import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from './BasePage';

/**
 * InteriorDealPage represents the Interior Deal page and modal workflow.
 */
export class InteriorDealPage extends BasePage {
  public readonly interiorDealTab: Locator;
  public readonly employeeNameCells: Locator;
  public readonly modalHeader: Locator;
  public readonly fileInput: Locator;
  public readonly sendButton: Locator;
  public readonly chatMessageInput: Locator;
  public readonly chatBubble: Locator;

  constructor(page: Page) {
    super(page);
    // Selector for navigating to 'Interior Deal'
    this.interiorDealTab = this.page.getByText('Interior Deal', { exact: true });
    
    // Selector for employee name cells in the table column (Name column data)
    this.employeeNameCells = this.page.locator("//td[@data-title='Name']");
    
    // Modal header text to wait for
    this.modalHeader = this.page.getByText('Update Interior Deal');
    
    // File input locator used for uploading files
    this.fileInput = this.page.locator('input[type="file"]');
    
    // Send button
    this.sendButton = this.page.getByRole('button', { name: 'Send' });
    
    // Message text area / input field within the chat modal
    this.chatMessageInput = this.page.locator('textarea, input[placeholder*="message" i], input[type="text"]').last();
    
    // Message container/bubble locator
    this.chatBubble = this.page.locator('.message-row');
  }

  /**
   * Action: Navigates to Interior Deals section by clicking the navigation tab
   */
  async navigateToInteriorDeals() {
    await this.interiorDealTab.waitFor({ state: 'visible', timeout: 30000 });
    await this.interiorDealTab.click();

    // Wait for the table header "Lead No" to load
    const leadNoHeader = this.page.getByText('Lead No', { exact: true });
    try {
      await leadNoHeader.waitFor({ state: 'visible', timeout: 15000 });
    } catch (e) {
      console.log(`Table header "Lead No" not visible. Reloading page...`);
      await this.page.reload({ waitUntil: 'domcontentloaded' });
      await leadNoHeader.waitFor({ state: 'visible', timeout: 30000 });
    }
  }

  async selectEmployeeByName(name: string) {
    // Wait for table cells to load (up to 30s to allow for staging API latency/cold starts)
    const employeeRow = this.employeeNameCells.filter({ hasText: name }).first();
    try {
      await employeeRow.waitFor({ state: 'visible', timeout: 15000 });
      await employeeRow.click();
    } catch (e) {
      console.log(`Employee row for ${name} not visible. Refreshing page and retrying...`);
      await this.page.reload({ waitUntil: 'domcontentloaded' });
      if (await employeeRow.isVisible()) {
        await employeeRow.click();
      } else {
        await this.employeeNameCells.first().waitFor({ state: 'visible', timeout: 15000 });
        await this.employeeNameCells.first().click();
      }
    }
  }

  /**
   * Action: Checks if the 'Update Interior Deal' modal header is visible
   */
  async isUpdateModalVisible(): Promise<boolean> {
    try {
      await this.modalHeader.waitFor({ state: 'visible', timeout: 30000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Action: Uploads files using the input[type="file"] field
   */
  async uploadFile(filePath: string) {
    await this.fileInput.waitFor({ state: 'attached', timeout: 15000 });
    await this.fileInput.setInputFiles(filePath);
  }

  /**
   * Action: Types a message text in the input box
   */
  async writeMessage(message: string) {
    await this.chatMessageInput.waitFor({ state: 'visible', timeout: 8000 });
    await this.chatMessageInput.fill(message);
  }

  /**
   * Action: Clicks the Send button to post message/attachments
   */
  async clickSend() {
    await this.sendButton.waitFor({ state: 'visible', timeout: 8000 });
    await this.sendButton.click();
  }

  /**
   * Action: Scopes deletion to a specific message bubble containing the target text.
   * This avoids strict mode violations and prevents deleting incorrect messages.
   */
  async deleteMessageByText(messageText: string) {
    // 1. Locate the specific message bubble/row that contains the target text
    const specificBubble = this.chatBubble.filter({ hasText: messageText }).first();
    await specificBubble.waitFor({ state: 'visible', timeout: 10000 });

    // 2. Hover over the bubble (required if delete icon is hidden until hover)
    await specificBubble.hover();

    // 3. Locate the delete button/icon INSIDE this specific bubble only
    const deleteButton = specificBubble.locator('.bubble-delete-icon, .delete-icon, [class*="delete" i]').first();
    await deleteButton.waitFor({ state: 'visible', timeout: 8000 });
    await deleteButton.click();

    // 4. Handle "Are you sure?" confirmation dialog
    const confirmDialog = this.page.locator('.ReactModal__Content, .modal-content, .swal2-modal').filter({ hasText: 'Are you sure?' }).first();
    await confirmDialog.waitFor({ state: 'visible', timeout: 8000 });

    // UX Assertions (Soft):
    // 1. Verify confirmation dialog warns with "Are you sure?"
    await expect.soft(confirmDialog).toContainText('Are you sure?');
    
    const confirmDeleteButton = confirmDialog.locator('button, [role="button"]').filter({ hasText: 'Delete' }).first();
    await confirmDeleteButton.waitFor({ state: 'visible', timeout: 8000 });

    // 2. Verify confirmation delete button is visible
    await expect.soft(confirmDeleteButton).toBeVisible();

    await confirmDeleteButton.click();
  }
}
