import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as blueprints from '../src/index.ts';

test('the entry point loads and exports nothing yet', () => {
  assert.deepEqual(Object.keys(blueprints), []);
});
