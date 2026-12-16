import type { ChatStreamEvent } from '../types/api.types';

export interface SseParser {
  /** Feeds decoded text as it arrives. Partial lines/events are buffered until complete. */
  feed(chunk: string): void;
  /** Call once when the stream ends to process any trailing buffered event. */
  flush(): void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

/**
 * Parses one SSE block (`event:` + `data:` lines).
 *
 * The live server emits `event:token` / `data:{"token":"..."}` with NO space after the colon,
 * while its README shows `event: token` with a space — so the field value is trimmed of one
 * optional leading space, per the SSE spec.
 */
function parseBlock(block: string): ChatStreamEvent | null {
  let eventName = 'message';
  const dataLines: string[] = [];

  for (const rawLine of block.split('\n')) {
    const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
    if (line === '' || line.startsWith(':')) {
      continue;
    }
    const separator = line.indexOf(':');
    const field = separator === -1 ? line : line.slice(0, separator);
    let value = separator === -1 ? '' : line.slice(separator + 1);
    if (value.startsWith(' ')) {
      value = value.slice(1);
    }
    if (field === 'event') {
      eventName = value;
    } else if (field === 'data') {
      dataLines.push(value);
    }
  }

  if (dataLines.length === 0) {
    return null;
  }

  const payload = safeJsonParse(dataLines.join('\n'));

  if (eventName === 'token') {
    if (isRecord(payload) && typeof payload['token'] === 'string') {
      return { type: 'token', token: payload['token'] };
    }
    return null;
  }

  if (eventName === 'done') {
    if (isRecord(payload) && typeof payload['id'] === 'string') {
      return { type: 'done', id: payload['id'] };
    }
    return null;
  }

  return null;
}

export function createSseParser(onEvent: (event: ChatStreamEvent) => void): SseParser {
  let buffer = '';

  function drain(final: boolean): void {
    let separatorIndex = buffer.indexOf('\n\n');
    while (separatorIndex !== -1) {
      const block = buffer.slice(0, separatorIndex);
      buffer = buffer.slice(separatorIndex + 2);
      const event = parseBlock(block);
      if (event) {
        onEvent(event);
      }
      separatorIndex = buffer.indexOf('\n\n');
    }
    if (final && buffer.trim() !== '') {
      const event = parseBlock(buffer);
      if (event) {
        onEvent(event);
      }
      buffer = '';
    }
  }

  return {
    feed(chunk: string): void {
      // Normalize CRLF on the whole buffer so a `\r\n` split across two chunks is still handled.
      buffer = (buffer + chunk).replace(/\r\n/g, '\n');
      drain(false);
    },
    flush(): void {
      drain(true);
    },
  };
}
