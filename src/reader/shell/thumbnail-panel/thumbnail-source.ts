/** Share only pending image loads. Completed crops belong to the panel's canvas LRU. */
export function createThumbnailSourceLoader(createImage = () => new Image()) {
  const pending = new Map<string, Promise<HTMLImageElement>>();
  return (src: string): Promise<HTMLImageElement> => {
    const existing = pending.get(src);
    if (existing) return existing;
    const request = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = createImage();
      image.decoding = 'async';
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = src;
    }).finally(() => pending.delete(src));
    pending.set(src, request);
    return request;
  };
}
