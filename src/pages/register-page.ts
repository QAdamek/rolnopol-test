import type { Locator, Page } from '@playwright/test';
import type { NewUser } from '../api/auth-client';

export class RegisterPage {
  readonly email: Locator;
  readonly displayedName: Locator;
  readonly password: Locator;
  readonly createAccount: Locator;
  /** The application confirms or rejects the registration in a pop-up notification. */
  readonly notification: Locator;

  constructor(private readonly page: Page) {
    this.email = page.getByLabel('Email');
    this.displayedName = page.getByLabel('Display Name');
    this.password = page.getByLabel('Password');
    this.createAccount = page.getByRole('button', { name: 'Create Account' });
    this.notification = page.getByRole('alert');
  }

  async open(): Promise<void> {
    await this.page.goto('/register.html');
  }

  async register(user: NewUser): Promise<void> {
    await this.email.fill(user.email);
    await this.displayedName.fill(user.displayedName);
    await this.password.fill(user.password);
    await this.createAccount.click();
  }
}
