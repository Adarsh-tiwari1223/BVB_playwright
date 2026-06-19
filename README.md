# Playwright + TypeScript E2E Test Automation Sandbox 🚀

Welcome! This repository is designed to help you **learn TypeScript and E2E Web Testing by doing**. It is structured according to industry best practices, using the **Page Object Model (POM)** design pattern.

---

## 📂 Project Architecture

```
BVB_playwright/
├── pages/               # Page Object Models (POM) - representation of web pages
│   ├── BasePage.ts      # Common methods & utilities shared by all pages
│   ├── LoginPage.ts     # Login form fields, buttons, and action helpers
│   └── SecurePage.ts    # Dashboard / Secure area after successful login
├── tests/               # Test suites (where assertions and E2E scenarios live)
│   ├── example.spec.ts  # Simple learning playground for playwright basics
│   └── login.spec.ts    # E2E test verifying login/logout flows using pages
├── playwright.config.ts # Global Playwright configuration (browsers, timeouts, reports)
├── tsconfig.json        # TypeScript compiler configurations
└── package.json         # NPM scripts and project dependencies
```

---

## 🧠 Core Concepts to Learn

### 1. TypeScript & Playwright Basics
- **`async` / `await`**: All web interactions (clicking, typing, waiting) are asynchronous because they communicate with a browser over a network. Every Playwright method returns a `Promise`, so you must prefix it with `await` (e.g., `await page.goto('/')`).
- **Locators**: Playwright uses `page.locator(selector)` to find elements. Locators are lazy (they don't look for the element until you perform an action on them), and they automatically wait for elements to be actionable (visible, enabled, stable).
- **Assertions**: We use `expect(locator).toBeVisible()` or `expect(page).toHaveURL()`. Playwright's assertions are **auto-retrying**—if an element is not immediately ready, Playwright will wait up to 5 seconds (configured in our config) before failing.

### 2. The Page Object Model (POM) Pattern
Instead of writing raw selectors (like `#username`, `.alert-success`) directly inside your tests, we define them inside **Page Classes** located in the `pages/` directory:
- **Selectors** (Locators) are declared in the page constructor.
- **Actions** (Methods like `login()`, `logout()`, `getAlertText()`) are functions inside the class.
- **Tests** just instantiate the Page class and call the methods.
*Why?* If the website developers change `#username` to `#user-id`, you only have to fix it in **one** place (`LoginPage.ts`) instead of fixing it in 20 different test files!

---

## 🛠️ How to Run the Tests

Open your terminal and run the following commands in this directory:

### 1. Run all tests in headless mode (default background execution)
```bash
npm test
```

### 2. Run tests with browser visible (headed mode)
This is great for watching the automation click and type in real-time:
```bash
npm run test:headed
```

### 3. Run in Playwright's Interactive UI Mode (Highly Recommended!)
Playwright has a state-of-the-art UI dashboard. It lets you inspect the timeline of every test, see step-by-step screenshots, inspect console logs, and hover over individual actions to see exactly what happened:
```bash
npm run test:ui
```

### 4. View HTML Report
If a test fails, Playwright automatically generates a detailed report showing logs, stack traces, and screenshots of the moment it failed:
```bash
npm run test:report
```

---

## 📖 Recommended Exercises to Start Learning
1. **Explore `tests/example.spec.ts`**: Read the lines. Try changing the text inside the assertions to see them fail and see how the error messages look.
2. **Add a new field/test**: Navigate to `https://practice.expandtesting.com/register` and see if you can create a `RegisterPage.ts` and write E2E tests for registration.
