import { defineConfig } from '@playwright/test';
import { config } from './src/config';

export default defineConfig({
  testDir: './tests',
  reporter: 'list',
  use: {
    baseURL: config.baseUrl,
  },
});
