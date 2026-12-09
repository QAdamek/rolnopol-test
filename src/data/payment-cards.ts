import type { PaymentCard } from '../api/financial-client';

/** The well-known Visa test number. Rolnopol only checks that the number passes the Luhn check. */
export const TEST_CARD: PaymentCard = {
  cardNumber: '4111111111111111',
  cvv: '123',
};
