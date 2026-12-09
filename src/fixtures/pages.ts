import { test as base } from '@playwright/test';
import { LoginPage } from '../pages/login-page';
import { ProfilePage } from '../pages/profile-page';
import { RegisterPage } from '../pages/register-page';

interface Pages {
  registerPage: RegisterPage;
  loginPage: LoginPage;
  profilePage: ProfilePage;
}

export const test = base.extend<Pages>({
  registerPage: async ({ page }, use) => {
    await use(new RegisterPage(page));
  },
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  profilePage: async ({ page }, use) => {
    await use(new ProfilePage(page));
  },
});
