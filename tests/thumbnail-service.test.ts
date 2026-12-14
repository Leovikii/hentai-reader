import { createThumbnailSourceLoader } from '../src/reader/shell/thumbnail-panel/thumbnail-source.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import type { GalleryItem } from '../src/core/gallery.ts';
import { createThumbnailPlan } from '../src/services/thumbnail-service.ts';

const item = (key: string, preview: GalleryItem['preview']): GalleryItem => ({
  key,
  viewerUrl: `${key}-viewer`,
  preview,
});

test('prefers cheap URL and sprite previews even when a full image is loaded', () => {
  assert.deepEqual(createThumbnailPlan(item('url', { kind: 'url', src: 'thumb' }), 'full'), {
    src: 'thumb',
    requestFullImage: false,
  });
  assert.deepEqual(createThumbnailPlan(item('sprite', {
    kind: 'sprite',
    src: 'sheet',
    crop: { x: 10, y: 20, width: 30, height: 40 },
  }), 'full'), {
    src: 'sheet',
    crop: { x: 10, y: 20, width: 30, height: 40 },
    requestFullImage: false,
  });
});

test('uses a loaded full image only when no cheap preview exists', () => {
  assert.deepEqual(createThumbnailPlan(item('none', { kind: 'none' })), {
    requestFullImage: true,
  });
  assert.deepEqual(createThumbnailPlan(item('none', { kind: 'none' }), 'decoded'), {
    src: 'decoded',
    requestFullImage: false,
  });
});

test('sprite crops share one pending image and failures allow a fresh request', async () => {
  const images: HTMLImageElement[] = [];
  const load = createThumbnailSourceLoader(() => {
    const image = {} as HTMLImageElement;
    images.push(image);
    return image;
  });
  const cells = Array.from({ length: 16 }, () => load('sheet'));
  assert.equal(images.length, 1);
  images[0].onload!(new Event('load'));
  for (const image of await Promise.all(cells)) assert.equal(image, images[0]);
  const failed = load('sheet');
  images[1].onerror!(new Event('error'));
  await assert.rejects(failed);
  const retry = load('sheet');
  images[2].onload!(new Event('load'));
  assert.equal(await retry, images[2]);
});
