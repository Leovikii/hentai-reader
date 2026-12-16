import { acquireImage, getCachedImage } from '../../services/image-load-runtime';
import type { ImageLoadLease } from '../../services/image-load-service';
import { LOAD_PRIORITY } from '../../state/load-policy';
import type { ReaderSession } from '../reader-session';

export type ReaderImagePhase = 'resolving' | 'switching-source' | 'downloading' | 'loaded' | 'error';

export interface ReaderSpreadItemData {
  src: '';
  w: number;
  h: number;
  hrSpreadDirection: 'ltr' | 'rtl';
  hrSpread: readonly {
    index: number;
    key: string;
    src: string;
    alt: string;
  }[];
}

export interface ReaderImageControllerDeps {
  getCurrentIndex: () => number;
  getActiveIndices?: () => readonly number[];
  onPhaseChange: (index: number, phase: ReaderImagePhase) => void;
  onAssetReady: (index: number) => void;
}

export interface ReaderImageController {
  getSpreadItemData(
    indices: readonly number[],
    width: number,
    height: number,
    direction: 'ltr' | 'rtl',
  ): ReaderSpreadItemData;
  getPhase(index: number): ReaderImagePhase;
  isLoading(index: number): boolean;
  updateWindow(indices: readonly number[], foreground: readonly number[]): void;
  dispose(): void;
}

export function createReaderImageController(
  session: ReaderSession,
  deps: ReaderImageControllerDeps,
): ReaderImageController {
  const failed = new Set<string>();
  const leases = new Map<string, { lease: ImageLoadLease; unsubscribe: () => void }>();
  let disposed = false;

  function releaseLease(url: string): void {
    const held = leases.get(url);
    if (!held) return;
    held.unsubscribe();
    held.lease.release();
    leases.delete(url);
  }

  function markLoadFailed(viewerUrl: string): void {
    releaseLease(viewerUrl);
    failed.add(viewerUrl);
    notify(viewerUrl);
  }

  function urlAt(index: number): string | undefined {
    const itemUrl = session.itemAt(index)?.viewerUrl;
    if (itemUrl) return itemUrl;
    const el = session.elementAt(index);
    return el?.dataset.url || el?.dataset.viewerUrl || undefined;
  }

  function getPhase(index: number): ReaderImagePhase {
    const url = urlAt(index);
    if (!url || failed.has(url)) return 'error';
    const servicePhase = leases.get(url)?.lease.phase;
    if (servicePhase === 'error' || servicePhase === 'cancelled') return 'error';
    if (servicePhase === 'resolving') return 'resolving';
    if (servicePhase === 'switching-source') return 'switching-source';
    return servicePhase === 'ready' ? 'loaded' : 'downloading';
  }

  function notify(url: string): void {
    for (const index of session.indicesOfViewerUrl(url)) deps.onPhaseChange(index, getPhase(index));
  }

  function ensureLease(index: number, viewerUrl: string): void {
    if (!viewerUrl || leases.has(viewerUrl) || disposed) return;
    const isActive = deps.getActiveIndices?.().includes(index) ?? index === deps.getCurrentIndex();
    const distance = Math.abs(index - deps.getCurrentIndex());
    const lease = acquireImage(viewerUrl, {
      intent: isActive ? 'foreground' : 'neighbor',
      priority: isActive ? LOAD_PRIORITY.foreground : LOAD_PRIORITY.foreground - distance,
    });
    // subscribe() reports the current phase synchronously, so publish the held
    // lease before attaching the listener and then fill in its disposer.
    const held = { lease, unsubscribe: () => {} };
    failed.delete(viewerUrl);
    leases.set(viewerUrl, held);
    held.unsubscribe = lease.subscribe(() => notify(viewerUrl));

    lease.result.then(asset => {
      if (disposed || leases.get(viewerUrl)?.lease !== lease) return;
      const indices = session.indicesOfViewerUrl(viewerUrl);
      if (!asset || !indices.length) {
        markLoadFailed(viewerUrl);
        return;
      }
      for (const index of indices) deps.onAssetReady(index);
    }).catch(() => {
      if (disposed || leases.get(viewerUrl)?.lease !== lease) return;
      markLoadFailed(viewerUrl);
    });
  }

  function getSource(index: number): string {
    const url = urlAt(index);
    if (!url || !session.elementAt(index)) return '';
    // Layout refreshes must not restart an exhausted source retry chain.
    if (failed.has(url) && !getCachedImage(url)) return '';
    ensureLease(index, url);
    if (leases.get(url)?.lease.phase !== 'ready') return '';
    return getCachedImage(url)?.src || '';
  }

  function getSpreadItemData(
    indices: readonly number[],
    width: number,
    height: number,
    direction: 'ltr' | 'rtl',
  ): ReaderSpreadItemData {
    return {
      src: '',
      w: Math.max(1, width),
      h: Math.max(1, height),
      hrSpreadDirection: indices.length > 1 && direction === 'rtl' ? 'rtl' : 'ltr',
      hrSpread: indices.map(index => ({
        index,
        key: session.itemAt(index)?.key ?? '',
        src: getSource(index),
        alt: `Page ${index + 1}`,
      })),
    };
  }

  function updateWindow(indices: readonly number[], foreground: readonly number[]): void {
    const keep = new Set(indices.map(urlAt));
    for (const url of failed) {
      if (!keep.has(url)) failed.delete(url);
    }
    for (const index of foreground) {
      const url = urlAt(index);
      if (url && failed.has(url)) ensureLease(index, url);
    }
    for (const url of leases.keys()) {
      if (!keep.has(url)) releaseLease(url);
    }
  }

  function dispose(): void {
    disposed = true;
    for (const url of Array.from(leases.keys())) releaseLease(url);
  }

  return {
    getSpreadItemData,
    getPhase,
    isLoading: index => {
      const phase = getPhase(index);
      return phase === 'resolving' || phase === 'switching-source' || phase === 'downloading';
    },
    updateWindow,
    dispose,
  };
}
