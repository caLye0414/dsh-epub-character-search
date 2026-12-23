#!/usr/bin/env node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, printValidation, validatePlugin } from './lib/plugin-checks.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { options } = parseArgs(process.argv.slice(2));
const tag = typeof options.tag === 'string' ? options.tag : undefined;

const result = await validatePlugin({ root, tag });
process.exit(printValidation(result));
