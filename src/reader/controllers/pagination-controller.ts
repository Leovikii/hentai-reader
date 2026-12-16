import type { GalleryPage } from '../../core/gallery';
import { EmptyGalleryPageError, type GalleryPageLoader } from '../../core/gallery-page-loader';
import type { ReaderAppContext } from '../contracts';
import type { ReaderSession } from '../reader-session';
import { READER_PREFETCH } from '../../state/load-policy';

export type PaginationDirection = 'next' | 'prev';

export interface ReaderPaginationControllerDeps {
  pageLoader: GalleryPageLoader;
  appendPage: (page: GalleryPage) => void;
  prependPage: (page: GalleryPage) => void;
  syncImages: () => void;
  afterPrepend: (itemCount: number) => void;
  onLoading: (direction: PaginationDirection) => void;
  onIdle: () => void;
  onError: (direction: PaginationDirection) => void;
  onPageAdded: (direction: PaginationDirection) => void;
}

export interface ReaderPaginationController {
  loadNext(): void;
  loadPrev(): void;
  checkNearEnd(): void;
}

export function createReaderPaginationController(
  session: ReaderSession,
  deps: ReaderPaginationControllerDeps,
  context: ReaderAppContext,
): ReaderPaginationController {
  function checkNearEnd(): void {
    if (!context.getNextUrl() || context.isPageFetching()) return;
    const remainingImages = session.imageCount - session.currentIndex;
    if (remainingImages <= READER_PREFETCH.ahead) void load('next');
  }

  async function load(direction: PaginationDirection): Promise<void> {
    const forward = direction === 'next';
    const url = forward ? context.getNextUrl() : context.getPrevUrl();
    if (!url || context.isPageFetching()) return;
    context.setPageFetching(true);
    try {
      deps.onLoading(direction);
      const page = await deps.pageLoader.loadPage(url).catch(error => {
        if (error instanceof EmptyGalleryPageError) return null;
        throw error;
      });
      if (!page) {
        if (forward) context.setNextUrl(null);
        else context.setPrevUrl(null);
        deps.onIdle();
        return;
      }
      if (forward) deps.appendPage(page);
      else deps.prependPage(page);
      deps.syncImages();
      if (!forward) deps.afterPrepend(page.items.length);
      deps.onPageAdded(direction);
      deps.onIdle();
    } catch (error) {
      console.error('[Single Page] Load failed', direction, error);
      deps.onError(direction);
      return;
    } finally {
      context.setPageFetching(false);
    }
    if (forward) checkNearEnd();
  }

  return {
    loadNext: () => load('next'),
    loadPrev: () => load('prev'),
    checkNearEnd,
  };
}
