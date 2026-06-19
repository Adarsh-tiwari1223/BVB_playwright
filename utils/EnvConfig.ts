import * as dotenv from 'dotenv';
import * as path from 'path';

// Load .env variables
dotenv.config({ path: path.resolve(__dirname, '../.env') });

/**
 * EnvConfig provides access to environment variables loaded from the .env file.
 */
export const EnvConfig = {
  BASE_ADMIN_URL: process.env.BASE_ADMIN_URL || 'https://adm.stg.bivocalbirds.com/login',
  BASE_CLIENT_URL: process.env.BASE_CLIENT_URL || 'https://stg.bivocalbirds.com/',
  USER_NAME: process.env.USER_NAME || 'ad@min.com',
  PASSWORD: process.env.PASSWORD || 'password@123',

  /**
   * Dynamically retrieves the credentials for any BVB role.
   * Maps role names like "Sales Head" or "Billing-Invoice" to ADMIN_ROLE_SALES_HEAD_EMAIL, etc.
   */
  getRoleCredentials(roleName: string) {
    const key = roleName.toUpperCase().replace(/[-\s]+/g, '_');
    const emailKey = `ADMIN_ROLE_${key}_EMAIL`;
    const passwordKey = `ADMIN_ROLE_${key}_PASSWORD`;
    return {
      email: process.env[emailKey] || `${key.toLowerCase().replace(/_/g, '')}@bivocalbirds.com`,
      password: process.env[passwordKey] || 'password@123'
    };
  }
};

