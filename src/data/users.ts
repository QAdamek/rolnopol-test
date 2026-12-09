import { randomUUID } from 'node:crypto';
import type { NewUser } from '../api/auth-client';

// Rolnopol accepts 3 to 20 letters, digits, spaces, hyphens and underscores, so no Polish diacritics.
const FARMER_NAMES = [
  'Jan Kowalski',
  'Anna Nowak',
  'Piotr Wisniewski',
  'Maria Wojcik',
  'Tomasz Kaminski',
  'Ewa Lewandowska',
  'Marek Zielinski',
  'Katarzyna Szymanska',
] as const;

/**
 * A user nobody has registered yet. The random part of the email keeps parallel workers and
 * repeated runs apart; the name only makes reports and screenshots easier to read.
 */
export function buildNewUser(overrides: Partial<NewUser> = {}): NewUser {
  const unique = randomUUID().slice(0, 8);
  const displayedName = pickOne(FARMER_NAMES);
  return {
    email: `${displayedName.toLowerCase().replace(' ', '.')}.${unique}@farm.test`,
    displayedName,
    password: `harvest-${unique}`,
    ...overrides,
  };
}

function pickOne<Item>(items: readonly [Item, ...Item[]]): Item {
  return items[Math.floor(Math.random() * items.length)] ?? items[0];
}
