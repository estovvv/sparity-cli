export type EventName = string;

export interface StreamEvent {
  event: string;
  id?: string;
  seq?: number;
  data: unknown;
  raw: string;
  line: number;
}

export interface ParseOptions {
  event?: string;
  strict?: boolean;
  maxLineLength?: number;
}

export interface ParseStats {
  lines: number;
  events: number;
  skipped: number;
  malformed: number;
}

export interface ParseResult {
  records: StreamEvent[];
  stats: ParseStats;
}

export class ParseError extends Error {
  readonly line: number;
  readonly raw: string;

  constructor(message: string, line: number, raw: string) {
    super(`line ${line}: ${message}`);
    this.name = 'ParseError';
    this.line = line;
    this.raw = raw;
  }
}

const DEFAULT_MAX_LINE_LENGTH = 1_048_576;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function malformed(stats: ParseStats, strict: boolean | undefined, message: string, line: number, raw: string): void {
  stats.malformed += 1;
  if (strict) {
    throw new ParseError(message, line, raw);
  }
}

function readEvent(value: Record<string, unknown>): string | null {
  if (typeof value.event === 'string' && value.event.length > 0) {
    return value.event;
  }
  if (typeof value.type === 'string' && value.type.length > 0) {
    return value.type;
  }
  return null;
}

function readOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function readOptionalSeq(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : undefined;
}

export function parseLine(raw: string, line: number, options: ParseOptions = {}): StreamEvent | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (trimmed.length > (options.maxLineLength ?? DEFAULT_MAX_LINE_LENGTH)) {
    throw new ParseError('line exceeds max length', line, raw);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'invalid json';
    throw new ParseError(detail, line, raw);
  }
  if (!isRecord(parsed)) {
    throw new ParseError('expected a json object', line, raw);
  }
  const event = readEvent(parsed);
  if (event === null) {
    throw new ParseError('missing event or type field', line, raw);
  }
  if (options.event !== undefined && event !== options.event) {
    return null;
  }
  const data = 'data' in parsed ? parsed.data : parsed;
  return {
    event,
    id: readOptionalString(parsed.id),
    seq: readOptionalSeq(parsed.seq),
    data,
    raw,
    line,
  };
}

export function parseStream(input: string, options: ParseOptions = {}): ParseResult {
  const records: StreamEvent[] = [];
  const stats: ParseStats = { lines: 0, events: 0, skipped: 0, malformed: 0 };
  const lines = input.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index] ?? '';
    if (raw.trim().length === 0) {
      continue;
    }
    stats.lines += 1;
    try {
      const record = parseLine(raw, index + 1, options);
      if (record === null) {
        stats.skipped += 1;
        continue;
      }
      records.push(record);
      stats.events += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'invalid event';
      malformed(stats, options.strict, message, index + 1, raw);
    }
  }
  return { records, stats };
}

export function summarize(result: ParseResult): string {
  const { stats } = result;
  return `lines=${stats.lines} events=${stats.events} skipped=${stats.skipped} malformed=${stats.malformed}`;
}
