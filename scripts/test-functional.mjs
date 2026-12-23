#!/usr/bin/env node
/**
 * Run every *.mjs functional test under tests/ with the current Node.js.
 * Tests are self-contained: they use temporary directories and local fake
 * model adapters, never a real DSH profile, network service, or credentials.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const testsDir = path.join(root, 'tests');
const tests = fs.readdirSync(testsDir)
  .filter((name) => name.endsWith('.mjs'))
  .sort();

if (tests.length === 0) {
  console.error('No functional tests found under tests/.');
  process.exit(1);
}

const failed = [];
const startedAt = Date.now();
for (const name of tests) {
  const start = Date.now();
  console.log(`\n→ ${name}`);
  const result = spawnSync(process.execPath, [path.join(testsDir, name)], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
  });
  if (result.error) console.error(result.error);
  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  if (result.status === 0) {
    console.log(`✓ ${name} (${elapsed}s)`);
  } else {
    console.error(`✗ ${name} (${elapsed}s, exit ${result.status ?? 'signal ' + result.signal})`);
    failed.push(name);
  }
}

const total = ((Date.now() - startedAt) / 1000).toFixed(1);
console.log('');
if (failed.length > 0) {
  console.error(`✗ ${failed.length}/${tests.length} functional test files failed (${total}s): ${failed.join(', ')}`);
  process.exit(1);
}
console.log(`✓ ${tests.length}/${tests.length} functional test files passed (${total}s).`);
