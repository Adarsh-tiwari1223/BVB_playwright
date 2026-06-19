import { TestInfo } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

/**
 * ReportHelper manages writing execution logs and organizing screenshots/videos
 * into clean, categorized directories under the reports/ folder.
 */
export class ReportHelper {
  /**
   * Saves test details, screenshots, and videos to reports/<category> folder.
   * @param testInfo The Playwright TestInfo metadata from the test execution
   * @param category The subdirectory category (e.g., 'login', 'client')
   */
  static async saveTestReport(testInfo: TestInfo, category: string) {
    const reportsDir = path.resolve(process.cwd(), 'reports', category);

    // 1. Create the reports/<category> folder if it doesn't exist
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true });
    }

    // Sanitize test title to use as a filename prefix
    const cleanTitle = testInfo.title.replace(/[^a-zA-Z0-9]/g, '_');
    const browser = testInfo.project.name;
    const filePrefix = `${cleanTitle}_${browser}`;

    // 2. Write custom execution logs
    const logPath = path.join(reportsDir, `${filePrefix}_execution.log`);
    const logContent = [
      `==================================================`,
      `TEST EXECUTION REPORT`,
      `==================================================`,
      `Test Case  : ${testInfo.title}`,
      `Browser    : ${browser}`,
      `Status     : ${(testInfo.status || 'unknown').toUpperCase()}`,
      `Duration   : ${(testInfo.duration / 1000).toFixed(2)} seconds`,
      `Completed  : ${new Date().toLocaleString()}`,
      `==================================================`,
      `Errors / Failures:`,
      `${testInfo.errors.map(err => err.message).join('\n') || 'None'}`,
      `==================================================`
    ].join('\n');

    fs.writeFileSync(logPath, logContent, 'utf-8');

    // 3. Copy E2E assets (screenshots, videos, trace files) to reports/<category>/
    for (const attachment of testInfo.attachments) {
      if (attachment.path && fs.existsSync(attachment.path)) {
        let extension = path.extname(attachment.path);
        let destName = '';

        // Standardize output filenames
        if (attachment.name === 'screenshot') {
          destName = `${filePrefix}_screenshot.png`;
        } else if (attachment.name === 'video') {
          destName = `${filePrefix}_video.webm`;
        } else if (attachment.name === 'trace') {
          destName = `${filePrefix}_trace.zip`;
        } else {
          destName = `${filePrefix}_${attachment.name}${extension}`;
        }

        const destPath = path.join(reportsDir, destName);
        
        // Copy file
        fs.copyFileSync(attachment.path, destPath);
        console.log(`[ReportHelper] Saved test artifact: ${destName} -> ${destPath}`);
      }
    }
  }
}
