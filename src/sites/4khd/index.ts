import type { SiteAdapter } from '../../core/site-adapter';
import { get4KHDPageNumber, extract4KHDImages, get4KHDNextUrl, get4KHDPrevUrl } from './gallery';

const parser = new DOMParser();

export const FourKHDAdapter: SiteAdapter = {
  name: '4KHD',
  scrollPolicy: { defaultEnabled: true, configurable: false },
  
  match(url: string) {
    return url.includes('4khd.com') || url.includes('xxtt.ink') || url.includes('uuss.uk') || url.includes('ssuu.uk');
  },

  async loadInitialPage(doc: Document, url: string) {
    const currentPageNum = get4KHDPageNumber(doc);
    const items = extract4KHDImages(doc, currentPageNum);
    const nextUrl = get4KHDNextUrl(doc, url);
    // Numbered galleries use 20 images per full batch. The terminal batch
    // alone cannot tell us the size of its predecessors.
    const perPage = currentPageNum > 1 && !nextUrl
      ? Math.max(20, items.length)
      : items.length || 20;

    return {
      pageUrl: url,
      items,
      nextUrl,
      prevUrl: get4KHDPrevUrl(doc, url),
      position: {
        startIndex: (currentPageNum - 1) * perPage,
        pageSize: perPage,
      },
    };
  },

  async resolveImage(url: string) {
    // 4KHD already provides direct image links in its gallery pages.
    // We just return it directly. No extra fetching needed!
    return { src: url, loadTimeoutMs: 30_000 };
  },

  async loadPage(url: string, signal?: AbortSignal) {
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error('Failed to fetch page');
    const html = await response.text();
    const doc = parser.parseFromString(html, 'text/html');
    const items = extract4KHDImages(doc);
    return {
      pageUrl: url,
      items,
      nextUrl: get4KHDNextUrl(doc, url),
      prevUrl: get4KHDPrevUrl(doc, url),
    };
  },

  getContainer() {
    const entryContent = document.querySelector('.entry-content, .wp-block-post-content');
    if (entryContent) return entryContent as HTMLElement;
    const basicExample = document.querySelector('#basicExample');
    if (basicExample && basicExample.parentElement) return basicExample.parentElement;
    return document.querySelector('.post-content') as HTMLElement | null;
  },

  hideOriginalElements() {
    const HIDDEN_SELECTORS = [
      '.centbtd', '.popup', '.wp-container-13', '.popup-iframe',
      '#basicExample', '.wp-block-image', '.page-link-box'
    ];
    const elements = Array.from(document.querySelectorAll<HTMLElement>(HIDDEN_SELECTORS.join(',')));
    const displays = elements.map(element => element.style.display);
    elements.forEach(el => {
      el.style.display = 'none';
    });
    return () => elements.forEach((element, index) => { element.style.display = displays[index]; });
  }
};
