import { describe, expect, it } from 'vitest';
import { createSseParser } from '../api/sseParser';
import type { ChatStreamEvent } from '../types/api.types';

function collect(chunks: string[]): ChatStreamEvent[] {
  const events: ChatStreamEvent[] = [];
  const parser = createSseParser((event) => events.push(event));
  for (const chunk of chunks) {
    parser.feed(chunk);
  }
  parser.flush();
  return events;
}

describe('createSseParser', () => {
  it('parses the live no-space wire format (`event:token` / `data:{...}`)', () => {
    const events = collect([
      'event:token\ndata:{"token":"Hello"}\n\nevent:token\ndata:{"token":" world"}\n\nevent:done\ndata:{"id":"msg-1"}\n\n',
    ]);

    expect(events).toEqual([
      { type: 'token', token: 'Hello' },
      { type: 'token', token: ' world' },
      { type: 'done', id: 'msg-1' },
    ]);
  });

  it('also accepts the README format with a space after the colon', () => {
    const events = collect([
      'event: token\ndata: {"token":"Hi"}\n\nevent: done\ndata: {"id":"msg-2"}\n\n',
    ]);

    expect(events).toEqual([
      { type: 'token', token: 'Hi' },
      { type: 'done', id: 'msg-2' },
    ]);
  });

  it('buffers events that are split across network chunks (including mid-JSON)', () => {
    const events = collect([
      'event:tok',
      'en\ndata:{"tok',
      'en":"Hel"}',
      '\n\nevent:token\ndata:{"token":"lo"}\n',
      '\nevent:done\ndata:{"id":"msg-3"}\n\n',
    ]);

    expect(events).toEqual([
      { type: 'token', token: 'Hel' },
      { type: 'token', token: 'lo' },
      { type: 'done', id: 'msg-3' },
    ]);
  });

  it('handles CRLF line endings, even when split across chunks', () => {
    const events = collect([
      'event:token\r\ndata:{"token":"A"}\r',
      '\n\r\nevent:done\r\ndata:{"id":"msg-4"}\r\n\r\n',
    ]);

    expect(events).toEqual([
      { type: 'token', token: 'A' },
      { type: 'done', id: 'msg-4' },
    ]);
  });

  it('ignores unknown events, comments and malformed JSON payloads', () => {
    const events = collect([
      ': keep-alive\n\n',
      'event:ping\ndata:{"ts":1}\n\n',
      'event:token\ndata:{not json}\n\n',
      'event:token\ndata:{"wrong":"shape"}\n\n',
      'event:token\ndata:{"token":"ok"}\n\n',
      'event:done\ndata:{"id":"msg-5"}\n\n',
    ]);

    expect(events).toEqual([
      { type: 'token', token: 'ok' },
      { type: 'done', id: 'msg-5' },
    ]);
  });

  it('flushes a trailing event that is not followed by a blank line', () => {
    const events = collect(['event:token\ndata:{"token":"tail"}']);

    expect(events).toEqual([{ type: 'token', token: 'tail' }]);
  });
});
