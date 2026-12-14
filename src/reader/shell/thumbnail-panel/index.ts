import { createThumbnailPanel, type ThumbnailPanelOptions } from './panel';
import { createMouseTracker } from './mouse-tracker';

export interface SidebarHandle {
  update: () => void;
  getElements: () => HTMLElement[];
  mountMouseTracker: () => () => void;
  openPanel: (keepOpen?: boolean) => void;
  closePanel: () => void;
  resetCentering: () => void;
}

/** Composes the reader thumbnail viewport and its edge interaction. */
export function createSidebar(
  onIndexChange: (index: number) => void,
  onScrollToBottom: (() => void) | undefined,
  onScrollToTop: (() => void) | undefined,
  options: ThumbnailPanelOptions,
): SidebarHandle {
  const panel = createThumbnailPanel(onIndexChange, onScrollToBottom, onScrollToTop, options);

  function applyPositionClasses() {
    const newPos = options.getThumbnailPosition();
    panel.getElement().classList.remove(`position-top`, `position-bottom`, `position-left`, `position-right`);

    panel.getElement().classList.add(`position-${newPos}`);
  }

  applyPositionClasses();

  options.subscribeSettingsChanged(applyPositionClasses);

  return {
    update: panel.update,
    getElements: () => [panel.getElement()],
    mountMouseTracker: () => createMouseTracker(panel, options.getThumbnailPosition, options.inputCapabilities.touchOnlyUi),
    openPanel: panel.openPanel,
    closePanel: panel.closePanel,
    resetCentering: panel.resetCentering,
  };
}
