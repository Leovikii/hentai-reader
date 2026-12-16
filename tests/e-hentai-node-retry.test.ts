import test from 'node:test';
import assert from 'node:assert/strict';
import { ImageLoadService } from '../src/services/image-load-service.ts';
import type { ImageLoadPhase } from '../src/core/image.ts';
import { EHentaiAdapter } from '../src/sites/e-hentai/index.ts';

class FixtureDOMParser {
  parseFromString(html: string): Document {
    const src = html.match(/\bsrc="([^"]+)"/)?.[1] ?? '';
    const onerror = html.match(/\bonerror="([^"]+)"/)?.[1] ?? '';
    const image = {
      src,
      getAttribute: (name: string) => name === 'onerror' ? onerror : null,
    };
    return {
      querySelector: (selector: string) => selector === '#img' && src ? image : null,
    } as unknown as Document;
  }
}

test('E-Hentai follows an nl chain and publishes the first healthy Hath source', async () => {
  const originalFetch = globalThis.fetch;
  const originalDOMParser = globalThis.DOMParser;
  const viewerRequests: Array<{ url: string; cache?: RequestCache }> = [];

  Object.defineProperty(globalThis, 'DOMParser', {
    value: FixtureDOMParser,
    configurable: true,
    writable: true,
  });
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    viewerRequests.push({ url, cache: init?.cache });
    const token = new URL(url).searchParams.get('nl');
    const html = token === 'node-c'
      ? '<img id="img" src="https://node-c.hath.network/h/2379dda717a73ddb24c4912d174d564bbc7358fb-89534-800-1200-wbp/key/image.webp">'
      : token === 'node-b'
        ? '<img id="img" src="https://node-b.hath.network/image.webp" onerror="return nl(\'node-c\')">'
        : '<img id="img" src="https://node-a.hath.network/image.webp" onerror="return nl(\'node-b\')">';
    return new Response(html, { status: 200 });
  }) as typeof fetch;

  try {
    const byteRequests: string[] = [];
    const phases: ImageLoadPhase[] = [];
    const service = new ImageLoadService({
      resolve: (url, context) => EHentaiAdapter.resolveImage(url, context),
      loadBytes: async src => {
        byteRequests.push(src);
        if (!src.includes('node-c')) throw new Error('simulated failed Hath node');
        return { width: 800, height: 1200 };
      },
      delay: async () => {},
    }, {
      resolveAttempts: 1,
      alternateSourceRetries: 2,
      freshResolveRetries: 0,
      retryDelay: 0,
      cacheEntries: 4,
    });

    const viewerUrl = 'https://e-hentai.org/s/token/1';
    const lease = service.acquire(viewerUrl, { intent: 'foreground', priority: 100 });
    const unsubscribe = lease.subscribe(phase => phases.push(phase));
    const asset = await lease.result;

    assert.equal(asset?.src, 'https://node-c.hath.network/h/2379dda717a73ddb24c4912d174d564bbc7358fb-89534-800-1200-wbp/key/image.webp');
    assert.deepEqual(asset?.sourceDimensions, { width: 800, height: 1200 });
    assert.deepEqual(byteRequests, [
      'https://node-a.hath.network/image.webp',
      'https://node-b.hath.network/image.webp',
      'https://node-c.hath.network/h/2379dda717a73ddb24c4912d174d564bbc7358fb-89534-800-1200-wbp/key/image.webp',
    ]);
    assert.deepEqual(viewerRequests, [
      { url: viewerUrl, cache: undefined },
      { url: `${viewerUrl}?nl=node-b`, cache: 'no-store' },
      { url: `${viewerUrl}?nl=node-c`, cache: 'no-store' },
    ]);
    assert.equal(phases.filter(phase => phase === 'switching-source').length, 2);
    assert.equal(phases[phases.length - 1], 'ready');

    unsubscribe();
    lease.release();
  } finally {
    globalThis.fetch = originalFetch;
    Object.defineProperty(globalThis, 'DOMParser', {
      value: originalDOMParser,
      configurable: true,
      writable: true,
    });
  }
});

test('E-Hentai bounds a hung viewer request without aborting the shared lifecycle', async () => {
  const originalFetch = globalThis.fetch;
  const originalSetTimeout = globalThis.setTimeout;
  const originalClearTimeout = globalThis.clearTimeout;
  let requestSignal: AbortSignal | undefined;
  let timeoutDelay = 0;

  globalThis.setTimeout = ((callback: TimerHandler, delay?: number) => {
    timeoutDelay = Number(delay);
    queueMicrotask(callback as () => void);
    return 1;
  }) as typeof setTimeout;
  globalThis.clearTimeout = (() => {}) as typeof clearTimeout;
  globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
    requestSignal = init?.signal ?? undefined;
    return new Promise<Response>((_resolve, reject) => {
      const rejectAborted = () => reject(requestSignal?.reason ?? new DOMException('Aborted', 'AbortError'));
      if (requestSignal?.aborted) rejectAborted();
      else requestSignal?.addEventListener('abort', rejectAborted, { once: true });
    });
  }) as typeof fetch;

  const lifecycleController = new AbortController();
  try {
    await assert.rejects(EHentaiAdapter.resolveImage(
      'https://e-hentai.org/s/token/hung',
      { priority: 100, force: false, signal: lifecycleController.signal },
    ), error => (error as Error).name === 'TimeoutError');
    assert.equal(timeoutDelay, 12_000);
    assert.equal(requestSignal?.aborted, true);
    assert.equal(lifecycleController.signal.aborted, false);
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.setTimeout = originalSetTimeout;
    globalThis.clearTimeout = originalClearTimeout;
  }
});

test('viewer body retains its limiter slot and cancellation signal until read', async t => {
  const requests: AbortSignal[] = [];
  const controllers = Array.from({ length: 4 }, () => new AbortController());
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    const signal = init.signal!;
    requests.push(signal);
    return { ok: true, text: () => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    }) };
  });
  const tasks = controllers.map(({ signal }, i) => EHentaiAdapter.resolveImage(
    'https://e-hentai.org/s/token/' + i, { signal, priority: 100, force: false },
  ));
  const settled = Promise.allSettled(tasks);
  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(requests.length, 3);
    controllers[0].abort();
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(requests[0].aborted, true);
    assert.equal(requests.length, 4);
  } finally {
    controllers.forEach(c => c.abort());
  }
  assert.ok((await settled).every(result => result.status === 'rejected'));
});

test('background viewer timeout includes body consumption', async t => {
  let deadline = 0;
  let expire!: () => void;
  t.mock.method(globalThis, 'setTimeout', (fn: () => void, ms: number) => {
    expire = fn;
    deadline = ms;
    return 123;
  });
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => ({
    ok: true,
    text: () => new Promise((_, reject) => {
      const signal = init.signal!;
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      queueMicrotask(expire);
    }),
  }));
  const { signal } = new AbortController();
  await assert.rejects(EHentaiAdapter.resolveImage('https://e-hentai.org/s/token/slow',
    { priority: 5, force: false, signal }), { name: 'TimeoutError' });
  assert.equal(deadline, 20_000);
  assert.equal(signal.aborted, false);
});

test('429 and 503 pause viewer and page requests before the next slot is granted', async t => {
  let now = Date.now();
  let calls = 0;
  let wake!: () => void;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'setTimeout', (fn: () => void, delay: number) => {
    if (delay <= 5010) wake = fn;
    return 123;
  });
  t.mock.method(globalThis, 'fetch', async () => {
    const status = [429, 503, 404][calls++];
    return new Response(null, { status });
  });
  const page = 'https://e-hentai.org/g/id/token/';
  await assert.rejects(EHentaiAdapter.loadPage(page), /429/);
  const viewer = EHentaiAdapter.resolveImage('https://e-hentai.org/s/token/1',
    { priority: 100, force: false, signal: new AbortController().signal });
  await Promise.resolve();
  assert.equal(calls, 1);
  now += 5010;
  wake();
  await assert.rejects(viewer, /503/);
  const retry = EHentaiAdapter.loadPage(page);
  await Promise.resolve();
  assert.equal(calls, 2);
  now += 5010;
  wake();
  await assert.rejects(retry, /404/);
  assert.equal(calls, 3);
});
