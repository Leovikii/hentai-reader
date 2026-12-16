import type { GalleryItem } from '../core/gallery';

/** Owns reader-local navigation and its live scroll-DOM registry. */
export class ReaderSession {
  private images: HTMLElement[] = [];
  private readonly indicesByUrl = new Map<string, number[]>();
  private index = 0;
  private navigated = false;
  private previousIndex = -1;
  private readonly getItems: () => readonly GalleryItem[];

  constructor(getItems: () => readonly GalleryItem[]) {
    this.getItems = getItems;
  }

  syncImages(images: HTMLElement[]): boolean {
    const changed = images.length !== this.images.length
      || images.some((image, index) => image !== this.images[index]);
    if (!changed) return false;
    this.images = images;
    this.indicesByUrl.clear();
    this.getItems().forEach((item, index) => {
      const indices = this.indicesByUrl.get(item.viewerUrl);
      if (indices) indices.push(index);
      else this.indicesByUrl.set(item.viewerUrl, [index]);
    });
    return true;
  }

  replaceImage(index: number, image: HTMLElement): void {
    if (index < 0 || index >= this.images.length) return;
    this.images[index] = image;
  }

  setCurrentIndex(index: number, trackNavigation = true): void {
    if (trackNavigation && this.previousIndex !== -1 && this.previousIndex !== index) {
      this.navigated = true;
    }
    this.previousIndex = index;
    this.index = index;
  }

  reset(startIndex: number): void {
    this.navigated = false;
    this.previousIndex = startIndex;
    this.index = startIndex;
  }

  prepend(count: number): void {
    this.index += count;
    this.previousIndex = this.index;
  }

  get currentIndex(): number { return this.index; }
  get lastIndex(): number { return this.previousIndex; }
  get hasNavigated(): boolean { return this.navigated; }
  get imageCount(): number { return this.images.length; }

  elementAt(index: number): HTMLElement | undefined {
    return this.images[index];
  }

  itemAt(index: number): GalleryItem | undefined {
    return this.getItems()[index];
  }

  indicesOfViewerUrl(url: string): readonly number[] {
    return this.indicesByUrl.get(url) ?? [];
  }

  snapshotImages(): readonly HTMLElement[] {
    return this.images;
  }
}

/** Source and display failures follow the item when a page is prepended. */
export function createReaderFailures(itemKeyAt: (index: number) => string) {
  const source = new Set<string>();
  const rendered = new Set<string>();

  function update(keys: Set<string>, index: number, failed: boolean): boolean {
    const key = itemKeyAt(index);
    if (!key || keys.has(key) === failed) return false;
    if (failed) keys.add(key);
    else keys.delete(key);
    return true;
  }

  return {
    sourceFailed: (index: number) => source.has(itemKeyAt(index)),
    renderFailed: (index: number) => rendered.has(itemKeyAt(index)),
    setSourceFailed: (index: number, failed: boolean) => update(source, index, failed),
    setRenderFailed: (index: number, failed: boolean) => update(rendered, index, failed),
    clear() {
      source.clear();
      rendered.clear();
    },
  };
}
