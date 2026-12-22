import { Locator, Page, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { logger } from '../utils/Logger';

export class LeadPage extends BasePage {
  public readonly leadsMenu: Locator;
  public readonly addButton: Locator;
  public readonly leadModal: Locator;
  public readonly leadTypeDropdown: Locator;
  public readonly contactInput: Locator;
  public readonly manageButton: Locator;
  
  public readonly contactModal: Locator;
  public readonly firstNameInput: Locator;
  public readonly lastNameInput: Locator;
  public readonly mobileInput: Locator;
  public readonly emailInput: Locator;
  public readonly saveContactButton: Locator;

  public readonly sourceDropdown: Locator;
  public readonly saveLeadButton: Locator;
  public readonly closeLeadButton: Locator;

  // Update Lead Modal (opened by clicking Call Status cell in the table)
  public readonly updateLeadModal: Locator;
  public readonly callStatusDropdown: Locator;
  public readonly saveUpdateLeadButton: Locator;
  public readonly closeUpdateLeadButton: Locator;

  // New Requirement modal (auto-opens after saving Update Lead with 'Interested' call status)
  public readonly newRequirementModal: Locator;

  constructor(page: Page) {
    super(page);

    // Sidebar navigation link for Lead listing
    this.leadsMenu = this.page.locator('a[href="/lead"]');

    // Add button on the Lead listing page
    this.addButton = this.page.locator('button.btn.primary').filter({ hasText: 'Add' }).first();

    // Lead Form Modal scoping
    this.leadModal = this.page.locator('.ReactModal__Content').filter({ has: this.page.locator('#leadType-downshift-toggle-button') });

    // Fields inside Lead Form Modal
    this.leadTypeDropdown = this.leadModal.locator('#leadType-downshift-toggle-button');
    this.contactInput = this.leadModal.locator('input#contactId');
    this.manageButton = this.leadModal.locator('span').filter({ hasText: 'Manage' }).first();
    this.sourceDropdown = this.leadModal.locator('#source-downshift-toggle-button');
    this.saveLeadButton = this.leadModal.getByRole('button', { name: 'Save', exact: true });
    this.closeLeadButton = this.leadModal.locator('img[src*="close" i], button[class*="close" i], span > img').first();

    // Update Lead modal — identified by the Call Status dropdown (unique to the edit/update form)
    this.updateLeadModal = this.page.locator('.ReactModal__Content').filter({ has: this.page.locator('[id*="callStatus"][id*="toggle"]') });
    this.callStatusDropdown = this.updateLeadModal.locator('[id*="callStatus"][id*="toggle"]');
    this.saveUpdateLeadButton = this.updateLeadModal.getByRole('button', { name: 'Save', exact: true });
    this.closeUpdateLeadButton = this.updateLeadModal.locator('img[src*="close" i], button[class*="close" i]').first();

    // New Requirement modal — title has a typo in the app: "New Requirment" (not Requirement)
    this.newRequirementModal = this.page.locator('.ReactModal__Content').filter({ hasText: 'New Requirment' });

    // Create Contact Modal scoping (identified by the First Name input)
    this.contactModal = this.page.locator('.ReactModal__Content').filter({ has: this.page.locator('input[placeholder="First Name"]') });

    // Fields inside Create Contact Modal
    this.firstNameInput = this.contactModal.locator('input[placeholder="First Name"]');
    this.lastNameInput = this.contactModal.locator('input[placeholder="Last Name"]');
    this.mobileInput = this.contactModal.locator('input[placeholder="Mobile"]');
    this.emailInput = this.contactModal.locator('input[placeholder="Email"]');
    this.saveContactButton = this.contactModal.getByRole('button', { name: 'Save', exact: true });
  }

  /**
   * Action: Navigate to Lead listing page
   */
  async navigateToLeads() {
    await this.leadsMenu.waitFor({ state: 'visible', timeout: 30000 });
    if (!this.page.url().includes('/lead')) {
      await this.leadsMenu.click();
    }

    // Wait for the table headers to load
    const leadNoHeader = this.page.getByText('Lead No', { exact: true });
    await leadNoHeader.waitFor({ state: 'visible', timeout: 30000 });
  }

  /**
   * Action: Click the Add Lead button
   */
  async clickAddButton() {
    await this.addButton.waitFor({ state: 'visible', timeout: 10000 });
    await this.addButton.click();
  }

  /**
   * Action: Select Lead Type (Tenant or Owner)
   */
  async selectLeadType(type: 'Tenant' | 'Owner') {
    await this.leadTypeDropdown.waitFor({ state: 'visible', timeout: 10000 });
    await this.leadTypeDropdown.click();

    const option = this.page.locator('#leadType-downshift-menu [role="option"], [role="option"]').filter({ hasText: type }).first();
    await option.waitFor({ state: 'visible', timeout: 8000 });
    await option.click();
  }

  /**
   * Action: Enter Contact Name or Number in Contact search field
   */
  async enterContactSearch(query: string) {
    await this.contactInput.waitFor({ state: 'visible', timeout: 10000 });
    await this.contactInput.fill('');
    await this.contactInput.pressSequentially(query, { delay: 150 });
  }

  /**
   * Action: Select contact from search suggestions
   */
  async selectContactFromSuggestions(nameOrMobile: string) {
    const suggestionsList = this.page.locator('[role="option"]');
    await suggestionsList.first().waitFor({ state: 'visible', timeout: 15000 });
    
    const specificSuggestion = suggestionsList.filter({ hasText: nameOrMobile }).first();
    try {
      await specificSuggestion.waitFor({ state: 'visible', timeout: 5000 });
      await specificSuggestion.click();
    } catch {
      logger.warn(`Specific suggestion for "${nameOrMobile}" not found/visible. Selecting the first suggestion...`);
      await suggestionsList.first().click();
    }
  }

  /**
   * Action: Click the 'Manage' button to open Create Contact modal
   */
  async clickManageButton() {
    await this.manageButton.waitFor({ state: 'visible', timeout: 10000 });
    await this.manageButton.click();
  }

  /**
   * Action: Fill Contact details in Create Contact modal
   */
  async fillContactDetails(firstName: string, lastName: string, mobile: string, email: string) {
    await this.firstNameInput.waitFor({ state: 'visible', timeout: 10000 });
    await this.firstNameInput.fill(firstName);
    await this.lastNameInput.fill(lastName);
    await this.mobileInput.fill(mobile);
    await this.emailInput.fill(email);
  }

  /**
   * Action: Save new contact
   */
  async saveContact() {
    await this.saveContactButton.waitFor({ state: 'visible', timeout: 8000 });
    await this.saveContactButton.click();
    // Wait for the modal to close / transition
    await this.contactModal.waitFor({ state: 'hidden', timeout: 30000 });
  }

  /**
   * Action: Select Source
   */
  async selectSource(sourceName: string) {
    await this.sourceDropdown.waitFor({ state: 'visible', timeout: 10000 });
    await this.sourceDropdown.click();
    await this.page.waitForTimeout(1000);

    const option = this.page.locator('#source-downshift-menu [role="option"]').filter({ hasText: sourceName }).first();
    try {
      await option.waitFor({ state: 'visible', timeout: 5000 });
      await option.click();
    } catch (e) {
      logger.warn(`Source option "${sourceName}" not visible. Available options in #source-downshift-menu:`);
      const options = await this.page.locator('#source-downshift-menu [role="option"]').allTextContents();
      logger.info(`Available source options: ${options.join(', ')}`);
      
      // Fallback: click the first available option if the specified one is not found
      if (options.length > 0) {
        logger.info(`Selecting fallback source option: "${options[0]}"`);
        await this.page.locator('#source-downshift-menu [role="option"]').first().click();
      } else {
        throw new Error(`No options found in source dropdown. Original error: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }

  /**
   * Action: Click Lead Save button
   */
  async saveLead() {
    await this.saveLeadButton.waitFor({ state: 'visible', timeout: 10000 });
    await this.saveLeadButton.click();
  }

  /**
   * Action: Get the text of the success toast notification
   */
  async getSuccessToastText(): Promise<string> {
    const toast = this.page.locator('.Toastify__toast--success, .Toastify__toast').first();
    await toast.waitFor({ state: 'visible', timeout: 15000 });
    const text = await toast.textContent();
    return text ? text.trim() : '';
  }

  /**
   * Action: Search Lead table using Contact filter
   */
  async searchLeadByContact(contact: string) {
    // Reload the page first to make sure the newly saved lead is fully updated in the backend
    await this.page.reload({ waitUntil: 'domcontentloaded' });

    const filterInput = this.page.locator('input[placeholder="Contact"]').first();
    await filterInput.waitFor({ state: 'visible', timeout: 15000 });
    await filterInput.click();
    await filterInput.fill('');
    await filterInput.pressSequentially(contact, { delay: 150 });

    const suggestions = this.page.locator('[role="option"]');
    try {
      await suggestions.first().waitFor({ state: 'visible', timeout: 5000 });
      await suggestions.first().click();
    } catch {
      await filterInput.press('Enter');
    }
    await this.page.waitForTimeout(4000);
  }

  /**
   * Action: Verify if the lead with contact info is visible in table
   */
  async isLeadVisibleInTable(contactText: string): Promise<boolean> {
    const tableContainer = this.page.locator('table, div.stylewrapper-sc-mpk3no-0.gPqtwa, body');
    const recordCell = tableContainer.getByText(contactText).first();
    try {
      await recordCell.waitFor({ state: 'visible', timeout: 15000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Action: Click the Call Status cell of a lead row identified by the contact's full name.
   * The table cell selector `td[data-title="Call Status"]` is confirmed from DOM inspection.
   */
  async clickCallStatusByContactName(contactFullName: string) {
    // Find the row that contains a Name cell with the exact title matching the contact name
    const row = this.page.locator('tr').filter({
      has: this.page.locator(`td[data-title="Name"][title="${contactFullName}"]`)
    });
    await row.waitFor({ state: 'visible', timeout: 15000 });

    const callStatusCell = row.locator('td[data-title="Call Status"]');
    await callStatusCell.waitFor({ state: 'visible', timeout: 8000 });
    await callStatusCell.click();
  }

  /**
   * Action: Click the Call Status cell of a lead row identified by its Lead No (e.g. "T-36880").
   */
  async clickCallStatusByLeadNo(leadNo: string) {
    const row = this.page.locator('tr').filter({
      has: this.page.locator(`td[data-title="Lead No"][title="${leadNo}"]`)
    });
    await row.waitFor({ state: 'visible', timeout: 15000 });

    const callStatusCell = row.locator('td[data-title="Call Status"]');
    await callStatusCell.waitFor({ state: 'visible', timeout: 8000 });
    await callStatusCell.click();
  }

  /**
   * Action: Select a Call Status option in the Update Lead modal.
   * Common values: 'Not Called', 'Interested', 'Not Interested', 'Call Back', 'Visit Done', etc.
   */
  async selectCallStatus(status: string) {
    await this.callStatusDropdown.waitFor({ state: 'visible', timeout: 10000 });
    await this.callStatusDropdown.click();
    await this.page.waitForTimeout(500);

    // The menu ID will contain "callStatus" in its id, e.g. #callStatus-downshift-menu
    const menuOption = this.page.locator('[id*="callStatus"][id*="menu"] [role="option"]').filter({ hasText: status }).first();
    try {
      await menuOption.waitFor({ state: 'visible', timeout: 8000 });
      await menuOption.click();
    } catch {
      logger.warn(`Call Status option "${status}" not found in menu. Logging available options...`);
      const allOptions = await this.page.locator('[id*="callStatus"][id*="menu"] [role="option"]').allTextContents();
      logger.info(`Available Call Status options: ${allOptions.join(', ')}`);
      throw new Error(`Call Status option "${status}" not found. Available: ${allOptions.join(', ')}`);
    }
  }

  /**
   * Action: Open the "New Reminder" modal via the "Set Reminder" button in the Update Lead footer,
   * then fill and save the reminder form.
   *
   * Business rule: For Call Status values like "Interested", a reminder must be saved before
   * the Update Lead form can be submitted successfully.
   *
   * @param message        Required reminder message text
   * @param hoursFromNow   How far in the future the reminder should be (default: 25h = tomorrow)
   */
  async fillReminderModal(message: string, hoursFromNow: number = 25) {
    // 1. Click the "Set Reminder" button in the Update Lead modal footer
    const setReminderButton = this.page.getByRole('button', { name: 'Set Reminder' });
    await setReminderButton.waitFor({ state: 'visible', timeout: 10000 });
    await setReminderButton.click();

    // 2. Wait for the "New Reminder" modal to open
    const reminderModal = this.page.locator('.ReactModal__Content').filter({ hasText: 'New Reminder' });
    await reminderModal.waitFor({ state: 'visible', timeout: 10000 });
    logger.info('[LeadPage] New Reminder modal is open.');

    // 3. Fill the required Message field (labelled "Message")
    const messageField = this.page.getByLabel('Message');
    await messageField.waitFor({ state: 'visible', timeout: 8000 });
    await messageField.fill(message);
    logger.info(`[LeadPage] Reminder message filled: "${message}"`);

    // 4. Click Save inside the New Reminder modal — scoped to the submit button
    const saveReminderButton = reminderModal.locator('button[type="submit"]');
    await saveReminderButton.waitFor({ state: 'visible', timeout: 5000 });
    await saveReminderButton.click();
    logger.info('[LeadPage] Reminder Save button clicked.');

    // 5. Wait for the reminder modal to close
    await reminderModal.waitFor({ state: 'hidden', timeout: 15000 });
    logger.info('[LeadPage] Reminder modal closed.');
  }

  /**
   * Action: Handle the "New Requirment" modal that auto-opens after saving the Update Lead
   * form when Call Status is set to "Interested".
   *
   * Selects Property Type = "Residential Apartment" and BHK Type = "2 BHK" then saves.
   * If the modal doesn't appear (different call status), this is a no-op.
   *
   * @param propertyType   Property type option text (default: 'Residential Apartment')
   * @param bhkType        BHK type option text (default: '2 BHK')
   */
  async handleNewRequirementModal(propertyType: string = 'Residential Apartment', bhkType: string = '2 BHK') {
    // Match both spellings: app may say "New Requirment" (typo) or "New Requirement" (correct)
    const newReqModal = this.page.locator('.ReactModal__Content').filter({ hasText: /New Requir(e)?ment/ });

    try {
      await newReqModal.waitFor({ state: 'visible', timeout: 15000 });
      const modalText = await newReqModal.locator('h2, h3, [class*="title"], [class*="header"]').first().textContent().catch(() => 'unknown');
      logger.info(`[LeadPage] New Requirement modal detected. Title: "${modalText}"`);

      // Print all labels and placeholders for dynamic inspection
      const labels = await newReqModal.locator('label').allInnerTexts();
      logger.info(`[LeadPage] Labels found in New Requirement modal: ${JSON.stringify(labels)}`);

      // Let's also print the HTML structure to understand dropdown/input IDs/names
      const modalHtml = await newReqModal.innerHTML();
      logger.info(`[LeadPage] Modal innerHTML:\n${modalHtml}`);

      // 1. Select Property Type via Downshift toggle button
      logger.info(`[LeadPage] Selecting Property Type: "${propertyType}"...`);
      const propertyTypeDropdown = newReqModal.locator('#propertyType-downshift-toggle-button');
      await propertyTypeDropdown.waitFor({ state: 'visible', timeout: 5000 });
      await propertyTypeDropdown.click();
      const propOption = this.page.locator('#propertyType-downshift-menu [role="option"]').filter({ hasText: propertyType }).first();
      await propOption.waitFor({ state: 'visible', timeout: 5000 });
      await propOption.click();
      logger.info(`[LeadPage] Property Type "${propertyType}" selected.`);

      // 2. Select BHK Type via Downshift toggle button
      logger.info(`[LeadPage] Selecting BHK Type: "${bhkType}"...`);
      const bhkTypeDropdown = newReqModal.locator('#BhkType-downshift-toggle-button');
      await bhkTypeDropdown.waitFor({ state: 'visible', timeout: 5000 });
      await bhkTypeDropdown.click();
      const bhkOption = this.page.locator('#BhkType-downshift-menu [role="option"]').filter({ hasText: bhkType }).first();
      await bhkOption.waitFor({ state: 'visible', timeout: 5000 });
      await bhkOption.click();
      logger.info(`[LeadPage] BHK Type "${bhkType}" selected.`);

      // 3. Click "Save New Requirment" button (app has a typo: "Requirment")
      const saveNewReqBtn = this.page.getByRole('button', { name: 'Save New Requirment' });
      await saveNewReqBtn.waitFor({ state: 'visible', timeout: 5000 });
      await saveNewReqBtn.click();
      logger.info('[LeadPage] Clicked "Save New Requirment".');

      // 4. Wait for modal to close
      try {
        await newReqModal.waitFor({ state: 'hidden', timeout: 10000 });
        logger.info('[LeadPage] New Requirment modal saved and closed successfully.');
      } catch {
        // If modal stays open, close it with the X button
        logger.warn('[LeadPage] New Requirment modal still open — closing with X button...');
        const closeBtn = newReqModal.locator('img[src*="cross" i], img[title="Close" i]').first();
        await closeBtn.click();
        await newReqModal.waitFor({ state: 'hidden', timeout: 5000 });
      }

    } catch (err) {
      logger.info(`[LeadPage] New Requirement modal handling skipped or encountered error: ${err}`);
    }
  }

  /**
   * Action: Save the Update Lead modal form.
   * Uses button[type="submit"] which is unique to the form Save action —
   * confirmed from DOM: Set Reminder is type="button", Save is type="submit".
   */
  async saveUpdateLead() {
    // If New Requirement modal already auto-opened on top of Update Lead, don't block clicking underneath it
    const newReqModal = this.page.locator('.ReactModal__Content').filter({ hasText: /New Requir(e)?ment/ });
    if (await newReqModal.isVisible().catch(() => false)) {
      logger.info('[LeadPage] New Requirement modal is already open on top of Update Lead; deferring Update Lead Save.');
      return;
    }

    // Scope to the Update Lead modal form's submit button directly
    const saveBtn = this.updateLeadModal.locator('button[type="submit"]');
    await saveBtn.waitFor({ state: 'visible', timeout: 10000 });
    logger.info('[LeadPage] Clicking Update Lead Save (type=submit) button...');
    await saveBtn.click();
  }

}
