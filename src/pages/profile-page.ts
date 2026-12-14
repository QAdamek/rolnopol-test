import { expect, type Locator, type Page } from '@playwright/test';

export class ProfilePage {
  readonly heading: Locator;
  readonly displayedName: Locator;
  readonly email: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Profile Information' });
    this.displayedName = page.getByTestId('displayed-name');
    this.email = page.getByTestId('email-value');
  }

  async expectLoaded(): Promise<void> {
    await expect(this.page, 'the profile page').toHaveURL(/\/profile\.html$/);
    await expect(this.heading, 'the profile page heading').toBeVisible();
  }
}
