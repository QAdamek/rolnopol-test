import { buildNewUser } from '../../src/data/users';
import { expect, test } from '../../src/fixtures';

test(
  'a visitor registers and signs in with the new account',
  { tag: ['@ui', '@smoke'] },
  async ({ browserName, registerPage, loginPage, profilePage }) => {
    test.fail(
      browserName === 'webkit' && process.platform === 'linux',
      'Known defect: Rolnopol marks its sign-in cookie as Secure on plain http, WebKit on Linux drops it and the sign-in never completes (docs/DECISIONS.md, decision 22)',
    );
    const visitor = buildNewUser();

    await test.step('Given a visitor on the registration page', async () => {
      await registerPage.open();
    });

    await test.step('When they create an account with an email, a display name and a password', async () => {
      await registerPage.register(visitor);
    });

    await test.step('Then they are told it worked and taken to the sign-in page', async () => {
      await expect(registerPage.notification, 'confirmation of the registration').toContainText(
        'Registration successful!',
      );
      await loginPage.expectLoaded();
    });

    await test.step('When they sign in with the new email and password', async () => {
      await loginPage.signIn(visitor);
    });

    await test.step('Then their profile shows the new account', async () => {
      await profilePage.expectLoaded();
      await expect(profilePage.email, 'email on the profile').toHaveText(visitor.email);
      await expect(profilePage.displayedName, 'display name on the profile').toHaveText(
        visitor.displayedName,
      );
    });
  },
);
