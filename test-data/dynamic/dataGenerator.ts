import { fakerEN_IN as faker } from '@faker-js/faker';

/**
 * DataGenerator uses the standard @faker-js/faker library configured for the
 * English-India (EN_IN) locale to generate local Indian E2E test data.
 */
export class DataGenerator {
  /**
   * Generates a realistic but random email address using Indian names.
   * Example: aarav.sharma782@bivocalbirds.com
   * @param prefix Optional prefix for the username
   */
  static generateRandomEmail(prefix?: string): string {
    const firstName = prefix || faker.person.firstName();
    const lastName = faker.person.lastName();
    const randomNum = faker.number.int({ min: 100, max: 999 });
    
    // Generates e.g. "aarav.sharma782@bivocalbirds.com"
    return `${firstName}.${lastName}${randomNum}@bivocalbirds.com`.toLowerCase();
  }

  /**
   * Generates a realistic 10-digit Indian mobile number starting with 7, 8, or 9.
   * Example: 9812345678
   */
  static generateRandomPhone(): string {
    const prefix = faker.helpers.arrayElement(['7', '8', '9']);
    const rest = faker.string.numeric(9);
    return prefix + rest;
  }

  /**
   * Generates a random alphanumeric string of a given length.
   */
  static generateRandomString(length: number = 8): string {
    return faker.string.alphanumeric(length);
  }

  /**
   * Generates a fully fake profile for signups using Indian locales.
   */
  static generateFakeUserProfile() {
    return {
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      email: this.generateRandomEmail(),
      phone: this.generateRandomPhone(),
      company: faker.company.name()
    };
  }

  /**
   * Generates a realistic dynamic Indian address.
   */
  static generateFakeIndianAddress() {
    return {
      streetAddress: faker.location.streetAddress(),
      city: faker.location.city(),
      state: faker.location.state(),
      pincode: faker.location.zipCode('######') // 6-digit Indian PIN code format
    };
  }
}
