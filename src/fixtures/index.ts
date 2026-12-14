import { mergeTests } from '@playwright/test';
import { test as farmersTest } from './farmers';
import { test as mockedApiTest } from './mocked-api';
import { test as pagesTest } from './pages';
import { test as sessionTest } from './session';

export { expect } from './api-matchers';
export type { Farmer } from './farmers';

export const test = mergeTests(sessionTest, farmersTest, pagesTest, mockedApiTest);
