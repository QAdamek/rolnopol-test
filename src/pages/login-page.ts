import { expect, type Locator, type Page } from '@playwright/test';

export interface Credentials {
  readonly email: string;
  readonly password: string;
}

export class LoginPage {
  readonly heading: Locator;
  readonly email: Locator;
  readonly password: Locator;
  readonly logIn: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Login to Your User Account' });
    this.email = page.getByLabel('Email');
    this.password = page.getByLabel('Password');
    this.logIn = page.getByRole('button', { name: 'Login', exact: true });
  }

  async expectLoaded(): Promise<void> {
    await expect(this.page, 'the sign-in page').toHaveURL(/\/login\.html$/);
    await expect(this.heading, 'the sign-in page heading').toBeVisible();
  }

  async signIn(credentials: Credentials): Promise<void> {
    await this.email.fill(credentials.email);
    await this.password.fill(credentials.password);
    await this.logIn.click();
  }
}
