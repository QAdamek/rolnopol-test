import { defineConfig } from 'allure';

export default defineConfig({
  name: 'Rolnopol test suite',
  output: './allure-report',
  // The report server is for the person who runs it, not for the rest of the network.
  host: '127.0.0.1',
  plugins: {
    awesome: {
      options: {
        // Playwright project first, then the spec file, so a test run in two browsers shows twice.
        groupBy: ['parentSuite', 'suite'],
      },
    },
  },
});
