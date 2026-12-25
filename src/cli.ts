#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseStream, summarize } from './parser.ts';

interface CliOptions {
  file: string;
  event?: string;
  strict: boolean;
  summary: boolean;
  maxLineLength?: number;
}

const USAGE = `usage: sparity <file> [--event <name>] [--strict] [--summary] [--max-line-length <n>]`;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function parseArgs(argv: string[]): CliOptions {
  let file = '';
  let event: string | undefined;
  let strict = false;
  let summary = false;
  let maxLineLength: number | undefined;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] ?? '';
    if (arg === '--event') {
      const value = argv[i + 1];
      if (!value) fail('--event requires a value');
      event = value;
      i += 1;
    } else if (arg === '--strict') {
      strict = true;
    } else if (arg === '--summary') {
      summary = true;
    } else if (arg === '--max-line-length') {
      const value = argv[i + 1];
      if (!value) fail('--max-line-length requires a value');
      const parsed = Number.parseInt(value, 10);
      if (!Number.isInteger(parsed) || parsed <= 0) fail('--max-line-length must be a positive integer');
      maxLineLength = parsed;
      i += 1;
    } else if (arg.startsWith('-')) {
      fail(`unknown option: ${arg}`);
    } else if (!file) {
      file = arg;
    } else {
      fail(`unexpected argument: ${arg}`);
    }
  }
  if (!file) fail(USAGE);
  return { file, event, strict, summary, maxLineLength };
}

function main(): void {
  const options = parseArgs(process.argv.slice(2));
  let input: string;
  try {
    input = readFileSync(options.file, 'utf8');
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'read failed';
    fail(detail);
  }
  const result = parseStream(input, {
    event: options.event,
    strict: options.strict,
    maxLineLength: options.maxLineLength,
  });
  if (options.summary) {
    console.log(summarize(result));
    return;
  }
  for (const record of result.records) {
    console.log(JSON.stringify({
      line: record.line,
      event: record.event,
      id: record.id,
      seq: record.seq,
      data: record.data,
    }));
  }
}

main();
