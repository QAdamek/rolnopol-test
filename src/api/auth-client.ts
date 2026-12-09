import { ApiClient } from './api-client';
import { sessionSchema } from './schemas/auth';

export interface NewUser {
  readonly email: string;
  /** 3 to 20 letters, digits, spaces, hyphens or underscores. */
  readonly displayedName: string;
  readonly password: string;
}

/** Registration and sign-in. Rolnopol keeps one session per user: a new one revokes the last. */
export class AuthClient extends ApiClient {
  register(user: NewUser) {
    return this.sendForData('POST', '/api/v1/register', sessionSchema, { data: user });
  }
}
