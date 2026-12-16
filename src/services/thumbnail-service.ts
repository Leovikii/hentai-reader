import type { GalleryItem, PreviewCrop } from '../core/gallery';

export interface ThumbnailPlan {
  src?: string;
  crop?: PreviewCrop;
}

/** Chooses a thumbnail source without depending on site-specific DOM metadata. */
export function createThumbnailPlan(item: GalleryItem, loadedSource?: string): ThumbnailPlan {
  switch (item.preview.kind) {
    case 'url':
      return { src: item.preview.src };
    case 'sprite':
      return { src: item.preview.src, crop: item.preview.crop };
    case 'derived':
    case 'none':
      return loadedSource ? { src: loadedSource } : {};
  }
}

// A 60-entry cache of at most 135,000 pixels each stays below 31 MiB RGBA.
// A separate long-edge cap keeps extremely narrow images within canvas limits.
export function thumbnailSize(width: number, height: number) {
  const scale = Math.min(1, 300 / width, 2048 / height, Math.sqrt(135_000 / (width * height)));
  return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
}
