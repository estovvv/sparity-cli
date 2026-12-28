import test from 'node:test';
import assert from 'node:assert/strict';

import { ParseError, parseLine, parseStream, summarize } from '../src/parser.ts';

const sample = [
  '{"event":"delta","id":"e1","seq":1,"data":{"text":"he"}}',
  '',
  '{"type":"done","data":null}',
  '{"event":"error","data":{"message":"boom"}}',
].join('\n');

test('parses ndjson events and tracks line numbers', () => {
  const result = parseStream(sample);
  assert.equal(result.records.length, 3);
  assert.equal(result.records[0]?.event, 'delta');
  assert.equal(result.records[0]?.line, 1);
  assert.equal(result.records[1]?.event, 'done');
  assert.equal(result.records[1]?.line, 3);
  assert.deepEqual(result.stats, { lines: 3, events: 3, skipped: 0, malformed: 0 });
});

test('filters by event name', () => {
  const result = parseStream(sample, { event: 'delta' });
  assert.equal(result.records.length, 1);
  assert.equal(result.records[0]?.id, 'e1');
  assert.equal(result.stats.skipped, 2);
});

test('keeps malformed lines in non-strict mode', () => {
  const input = '{"event":"delta","data":1}\nnot json\n{"event":"done"}';
  const result = parseStream(input);
  assert.equal(result.records.length, 2);
  assert.equal(result.stats.malformed, 1);
});

test('throws on malformed lines in strict mode', () => {
  assert.throws(
    () => parseStream('{"event":"delta"}\nnot json', { strict: true }),
    (error: unknown) => error instanceof ParseError && error.line === 2,
  );
});

test('rejects lines over the configured limit', () => {
  const line = `{"event":"delta","data":"${'x'.repeat(40)}"}`;
  assert.throws(() => parseLine(line, 7, { maxLineLength: 20 }), ParseError);
});

test('parseLine returns null for blank lines', () => {
  assert.equal(parseLine('   ', 4), null);
});

test('parseLine requires an event or type field', () => {
  assert.throws(() => parseLine('{"data":1}', 2), ParseError);
});

test('summarize reports counters', () => {
  const result = parseStream('{"event":"delta"}\nbad');
  assert.equal(summarize(result), 'lines=2 events=1 skipped=0 malformed=1');
});
