'use client';

/**
 * ImageViewer — an image that opens out of the page over a blur, to zoom into
 * and swipe through, faithfully adapted from PanelUI's ImageViewer for web.
 *
 * ```tsx
 * <ImageViewer>
 *   <ImageViewer.Trigger src="/photo.jpg" alt="Harbour" radius={12} />
 * </ImageViewer>
 * ```
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { animate, useReducedMotion } from 'motion/react';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  RotateCcwIcon,
  XIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  clamp,
  coverSize,
  dragFade,
  dragIntent,
  dragScale,
  fitWithin,
  focalTranslation,
  hitsRect,
  lerp,
  lerpRect,
  normalizeWheelDelta,
  panRange,
  rubberBandClamp,
  shouldDismiss,
  snapPage,
  type DragIntent,
  type Rect,
  type Size,
} from './geometry';

const PAGE_GAP = 16;
const DEFAULT_INSET = 16;
const DEFAULT_CORNER_RADIUS = 16;

const OPEN_SPRING = { type: 'spring' as const, stiffness: 320, damping: 34, mass: 1, restDelta: 0.003, restSpeed: 0.03 };
const CLOSE_TRANSITION = { duration: 0.24, ease: [0.4, 0, 0.2, 1] as const };
const SETTLE_SPRING = { type: 'spring' as const, stiffness: 340, damping: 34, mass: 1, restDelta: 0.003, restSpeed: 0.03 };

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/* -------------------------------------------------------------------------- */
/* Controllable state helper                                                  */
/* -------------------------------------------------------------------------- */

function useControllable<T>(
  valueProp: T | undefined,
  defaultValue: T,
  onChange?: (next: T) => void,
): [T, (next: T) => void] {
  const [inner, setInner] = useState<T>(defaultValue);
  const controlled = valueProp !== undefined;
  const value = controlled ? valueProp : inner;
  const live = useRef({ controlled, value, onChange });
  live.current = { controlled, value, onChange };

  const setValue = useCallback((next: T) => {
    if (Object.is(next, live.current.value)) return;
    if (!live.current.controlled) setInner(next);
    live.current.onChange?.(next);
  }, []);

  return [value, setValue];
}

/* -------------------------------------------------------------------------- */
/* Trigger Registry Store                                                     */
/* -------------------------------------------------------------------------- */

interface ViewerItem {
  id: string;
  order: number;
  index?: number;
  src: string;
  fullSrc?: string;
  alt?: string;
  caption?: ReactNode;
  radius: number;
  size: Size | null;
  getNode: () => HTMLElement | null;
  getRect: () => Rect | null;
}

class ViewerStore {
  private items = new Map<string, ViewerItem>();
  private listeners = new Set<() => void>();
  private cached: ViewerItem[] = [];
  private nextOrder = 0;

  register(id: string, entry: Omit<ViewerItem, 'id' | 'order'>): () => void {
    const existing = this.items.get(id);
    const order = existing?.order ?? this.nextOrder++;
    this.items.set(id, { id, order, ...entry });
    this.rebuild();
    return () => {
      this.items.delete(id);
      this.rebuild();
    };
  }

  update(id: string, patch: Partial<Omit<ViewerItem, 'id' | 'order'>>): void {
    const existing = this.items.get(id);
    if (!existing) return;
    this.items.set(id, { ...existing, ...patch });
    this.rebuild();
  }

  list(): ViewerItem[] {
    return this.cached;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): ViewerItem[] => this.cached;

  private rebuild(): void {
    this.cached = [...this.items.values()].sort((a, b) => {
      const aHas = a.index !== undefined;
      const bHas = b.index !== undefined;
      if (aHas && bHas && a.index !== b.index) return a.index! - b.index!;
      if (aHas !== bHas) return aHas ? -1 : 1;

      const nodeA = a.getNode();
      const nodeB = b.getNode();
      if (nodeA && nodeB && nodeA !== nodeB && typeof nodeA.compareDocumentPosition === 'function') {
        const pos = nodeA.compareDocumentPosition(nodeB);
        if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
        if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
      }
      return a.order - b.order;
    });
    for (const listener of this.listeners) listener();
  }
}

/* -------------------------------------------------------------------------- */
/* Context                                                                    */
/* -------------------------------------------------------------------------- */

interface ViewerContextValue {
  store: ViewerStore;
  hiddenId: string | null;
  openItem: (id: string) => void;
}

const ViewerContext = createContext<ViewerContextValue | null>(null);

export function useImageViewerContext(): ViewerContextValue | null {
  return useContext(ViewerContext);
}

/* -------------------------------------------------------------------------- */
/* Root                                                                       */
/* -------------------------------------------------------------------------- */

export interface ImageViewerProps {
  children?: ReactNode;
  /** Controlled open state. */
  open?: boolean;
  /** Initial open state when uncontrolled. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Controlled page — which trigger's image is showing, in page order. */
  index?: number;
  /** Initial page when uncontrolled. */
  defaultIndex?: number;
  onIndexChange?: (index: number) => void;
  /** Blur the page behind the picture. */
  blur?: boolean;
  /** How far zoom can go, as a multiple of the fitted size. */
  maxScale?: number;
  /** Where a double click / double tap zooms to, as a multiple of the fitted size. */
  doubleTapScale?: number;
  /** Draw the close button. Clicking outside the picture or dragging it away also close it. */
  showClose?: boolean;
  /** Accessible label for the close button. */
  closeLabel?: string;
  /** Space kept between the open picture and the edges of the viewport, in pixels. */
  inset?: number;
  /** Corner radius of the open picture, in pixels. */
  cornerRadius?: number;
  /** Reading direction of the gallery. */
  dir?: 'ltr' | 'rtl';
}

function ImageViewerRoot({
  children,
  open,
  defaultOpen = false,
  onOpenChange,
  index,
  defaultIndex = 0,
  onIndexChange,
  blur = true,
  maxScale = 4,
  doubleTapScale = 2.5,
  showClose = true,
  closeLabel = 'Đóng',
  inset = DEFAULT_INSET,
  cornerRadius = DEFAULT_CORNER_RADIUS,
  dir = 'ltr',
}: ImageViewerProps) {
  const storeRef = useRef<ViewerStore | null>(null);
  storeRef.current ??= new ViewerStore();
  const store = storeRef.current;

  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange);
  const [page, setPage] = useControllable(index, defaultIndex, onIndexChange);

  const [mounted, setMounted] = useState(isOpen);
  if (isOpen && !mounted) setMounted(true);
  const [hiddenId, setHiddenId] = useState<string | null>(null);
  const [clientMounted, setClientMounted] = useState(false);

  useEffect(() => {
    setClientMounted(true);
  }, []);

  const openItem = useCallback(
    (id: string) => {
      const at = store.list().findIndex((item) => item.id === id);
      if (at < 0) return;
      setPage(at);
      setOpen(true);
    },
    [setOpen, setPage, store],
  );

  const requestClose = useCallback(() => setOpen(false), [setOpen]);
  const exited = useCallback(() => {
    setMounted(false);
    setHiddenId(null);
  }, []);

  const context = useMemo<ViewerContextValue>(
    () => ({ store, hiddenId, openItem }),
    [store, hiddenId, openItem],
  );

  return (
    <ViewerContext.Provider value={context}>
      {children}
      {clientMounted && mounted && typeof document !== 'undefined'
        ? createPortal(
            <ViewerOverlay
              store={store}
              open={isOpen}
              index={page}
              onIndexChange={setPage}
              onRequestClose={requestClose}
              onExited={exited}
              onShow={setHiddenId}
              blur={blur}
              maxScale={maxScale}
              doubleTapScale={doubleTapScale}
              showClose={showClose}
              closeLabel={closeLabel}
              inset={inset}
              cornerRadius={cornerRadius}
              sign={dir === 'rtl' ? -1 : 1}
            />,
            document.body,
          )
        : null}
    </ViewerContext.Provider>
  );
}
ImageViewerRoot.displayName = 'ImageViewer';

/* -------------------------------------------------------------------------- */
/* Trigger                                                                    */
/* -------------------------------------------------------------------------- */

export interface ImageViewerTriggerProps
  extends Omit<ComponentProps<'button'>, 'onClick' | 'children'> {
  /** Image source URL. */
  src: string;
  /** Optional higher-resolution image loaded when the viewer opens. */
  fullSrc?: string;
  /** Description for screen readers. */
  alt?: string;
  /** Caption shown below the open picture. */
  caption?: ReactNode;
  /** Explicit page order in the gallery. */
  index?: number;
  /** Intrinsic image width, if known before load. */
  width?: number;
  /** Intrinsic image height, if known before load. */
  height?: number;
  /** Corner radius of the trigger, in pixels, to start the flight animation cleanly. */
  radius?: number;
  /** Classes on the default `<img>` when `children` is omitted. */
  imgClassName?: string;
  /** Custom thumbnail content (for example a framed card). */
  children?: ReactNode;
}

function ImageViewerTrigger({
  src,
  fullSrc,
  alt,
  caption,
  index,
  width,
  height,
  radius = 12,
  className,
  imgClassName,
  children,
  style,
  ...props
}: ImageViewerTriggerProps) {
  const ctx = useContext(ViewerContext);
  if (!ctx) {
    throw new Error('ImageViewer.Trigger must be used within an <ImageViewer>');
  }

  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const measuredSizeRef = useRef<Size | null>(
    width && height ? { width, height } : null,
  );

  const readImageSize = useCallback((): Size | null => {
    if (width && height) return { width, height };
    const node = triggerRef.current;
    const img = node?.querySelector('img');
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      return { width: img.naturalWidth, height: img.naturalHeight };
    }
    return measuredSizeRef.current;
  }, [width, height]);

  const getRect = useCallback((): Rect | null => {
    const node = triggerRef.current;
    if (!node) return null;
    const nodeRect = node.getBoundingClientRect();
    const img = node.querySelector('img');
    if (img) {
      const imgRect = img.getBoundingClientRect();
      const cs = getComputedStyle(node);
      const clips =
        cs.overflow !== 'visible' ||
        cs.overflowX !== 'visible' ||
        cs.overflowY !== 'visible';
      if (clips) {
        const left = Math.max(imgRect.left, nodeRect.left);
        const top = Math.max(imgRect.top, nodeRect.top);
        const right = Math.min(imgRect.right, nodeRect.right);
        const bottom = Math.min(imgRect.bottom, nodeRect.bottom);
        if (right > left && bottom > top) {
          return { x: left, y: top, width: right - left, height: bottom - top };
        }
      } else if (imgRect.width > 0 && imgRect.height > 0) {
        return { x: imgRect.left, y: imgRect.top, width: imgRect.width, height: imgRect.height };
      }
    }
    if (nodeRect.width <= 0 || nodeRect.height <= 0) return null;
    return { x: nodeRect.left, y: nodeRect.top, width: nodeRect.width, height: nodeRect.height };
  }, []);

  useIsomorphicLayoutEffect(() => {
    return ctx.store.register(id, {
      index,
      src,
      fullSrc,
      alt,
      caption,
      radius,
      size: readImageSize(),
      getNode: () => triggerRef.current,
      getRect,
    });
  }, [ctx.store, id]);

  useEffect(() => {
    ctx.store.update(id, {
      index,
      src,
      fullSrc,
      alt,
      caption,
      radius,
      size: readImageSize(),
      getNode: () => triggerRef.current,
      getRect,
    });
  }, [ctx.store, id, index, src, fullSrc, alt, caption, radius, readImageSize, getRect]);

  useEffect(() => {
    const node = triggerRef.current;
    const img = node?.querySelector('img');
    if (!img) return;
    const handleLoad = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        measuredSizeRef.current = { width: img.naturalWidth, height: img.naturalHeight };
        ctx.store.update(id, { size: measuredSizeRef.current });
      }
    };
    if (img.complete) handleLoad();
    img.addEventListener('load', handleLoad);
    return () => img.removeEventListener('load', handleLoad);
  }, [ctx.store, id, src]);

  const hidden = ctx.hiddenId === id;

  return (
    <button
      ref={triggerRef}
      type="button"
      data-slot="image-viewer-trigger"
      data-viewer-hidden={hidden ? '' : undefined}
      onClick={() => ctx.openItem(id)}
      aria-label={alt || 'Xem ảnh'}
      style={{
        ...style,
        opacity: hidden ? 0 : style?.opacity,
      }}
      className={cn(
        'relative overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[viewer-hidden]:pointer-events-none',
        className,
      )}
      {...props}
    >
      {children ?? (
        <img
          src={src}
          alt={alt ?? ''}
          className={cn('size-full object-cover block', imgClassName)}
        />
      )}
    </button>
  );
}
ImageViewerTrigger.displayName = 'ImageViewer.Trigger';

/* -------------------------------------------------------------------------- */
/* Overlay                                                                    */
/* -------------------------------------------------------------------------- */

interface ViewerOverlayProps {
  store: ViewerStore;
  open: boolean;
  index: number;
  onIndexChange: (index: number) => void;
  onRequestClose: () => void;
  onExited: () => void;
  onShow: (id: string | null) => void;
  blur: boolean;
  maxScale: number;
  doubleTapScale: number;
  showClose: boolean;
  closeLabel: string;
  inset: number;
  cornerRadius: number;
  sign: 1 | -1;
}

function ViewerOverlay({
  store,
  open,
  index,
  onIndexChange,
  onRequestClose,
  onExited,
  onShow,
  blur,
  maxScale,
  doubleTapScale,
  showClose,
  closeLabel,
  inset,
  cornerRadius,
  sign,
}: ViewerOverlayProps) {
  const items = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const reduced = Boolean(useReducedMotion());
  const count = items.length;
  const page = count > 0 ? clamp(index, 0, count - 1) : 0;
  const currentItem = items[page];

  const [viewport, setViewport] = useState<Size>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [isPanning, setIsPanning] = useState(false);
  const [naturalSizes, setNaturalSizes] = useState<Record<string, Size>>({});
  const [fullLoadedIds, setFullLoadedIds] = useState<Record<string, boolean>>({});
  const [captionHeight, setCaptionHeight] = useState(0);

  const controlsRef = useRef<HTMLDivElement>(null);
  const chromeRef = useRef<HTMLDivElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);

  const hasCaption = currentItem?.caption !== undefined && currentItem?.caption !== null;

  useIsomorphicLayoutEffect(() => {
    if (!hasCaption || !captionRef.current) {
      setCaptionHeight(0);
      return;
    }
    const node = captionRef.current;
    const syncHeight = () => {
      const next = node.offsetHeight;
      setCaptionHeight((prev) => (prev === next ? prev : next));
    };
    syncHeight();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(syncHeight);
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasCaption, currentItem?.caption, viewport.width]);

  // Frame the fitted image cleanly between the top control bar and bottom caption
  // (plus side navigation arrows on wide screens) using asymmetric panRange math.
  const box = useMemo<Rect>(() => {
    const safeInset = clamp(
      inset,
      0,
      Math.max(0, Math.min(viewport.width, viewport.height) / 4),
    );
    const topPad = Math.max(safeInset, 68);
    const measuredCaption = captionHeight > 0 ? captionHeight : 68;
    const bottomPad = hasCaption
      ? Math.min(Math.max(safeInset, measuredCaption + 28), Math.floor(viewport.height * 0.35))
      : Math.max(safeInset, 24);
    const sidePad = count > 1 && viewport.width >= 640 ? Math.max(safeInset, 68) : safeInset;
    return {
      x: sidePad,
      y: topPad,
      width: Math.max(viewport.width - sidePad * 2, 1),
      height: Math.max(viewport.height - topPad - bottomPad, 1),
    };
  }, [viewport.width, viewport.height, inset, hasCaption, captionHeight, count]);

  const pageWidth = viewport.width + PAGE_GAP;

  const surfaceRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const activeFrameRef = useRef<HTMLDivElement>(null);
  const activePictureRef = useRef<HTMLDivElement>(null);
  const lastFrameLayoutRef = useRef<{ node: HTMLDivElement; x: number; y: number; width: number; height: number } | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const prevOpenRef = useRef<boolean | null>(null);

  const stateRef = useRef({
    t: 0,
    scale: 1,
    targetScale: 1,
    tx: 0,
    ty: 0,
    dragX: 0,
    dragY: 0,
    shrink: 1,
    fade: 1,
    chrome: 0,
    chromeOn: true,
    pagerX: -page * pageWidth * sign,
    origin: null as Rect | null,
    originRadius: 12,
    phase: 'opening' as 'opening' | 'open' | 'closing',
  });

  const flightAnimRef = useRef<{ stop: () => void } | null>(null);
  const pagerAnimRef = useRef<{ stop: () => void } | null>(null);
  const zoomAnimRef = useRef<{ stop: () => void } | null>(null);
  const chromeAnimRef = useRef<{ stop: () => void } | null>(null);

  const stopFlightAnim = useCallback(() => {
    flightAnimRef.current?.stop();
    flightAnimRef.current = null;
  }, []);

  const stopPagerAnim = useCallback(() => {
    pagerAnimRef.current?.stop();
    pagerAnimRef.current = null;
  }, []);

  const stopZoomAnim = useCallback(() => {
    zoomAnimRef.current?.stop();
    zoomAnimRef.current = null;
  }, []);

  const stopChromeAnim = useCallback(() => {
    chromeAnimRef.current?.stop();
    chromeAnimRef.current = null;
  }, []);

  const stopAllAnims = useCallback(() => {
    stopFlightAnim();
    stopPagerAnim();
    stopZoomAnim();
    stopChromeAnim();
  }, [stopFlightAnim, stopPagerAnim, stopZoomAnim, stopChromeAnim]);

  const getItemSize = useCallback(
    (item: ViewerItem | undefined): { size: Size; known: boolean } => {
      if (!item) return { size: { width: box.width, height: box.height }, known: false };
      const resolved = naturalSizes[item.id] ?? item.size;
      if (resolved && resolved.width > 0 && resolved.height > 0) {
        return { size: resolved, known: true };
      }
      return { size: { width: box.width, height: box.height }, known: false };
    },
    [box.width, box.height, naturalSizes],
  );

  const syncZoomFlag = useCallback((scaleValue: number) => {
    const nextZoomed = scaleValue > 1.01;
    setIsZoomed((prev) => (prev === nextZoomed ? prev : nextZoomed));
    const nextPct = Math.round(scaleValue * 100);
    setZoomPercent((prev) => (prev === nextPct ? prev : nextPct));
  }, []);

  const openRef = useRef(open);
  openRef.current = open;

  const applyFrameStyles = useCallback(() => {
    const s = stateRef.current;
    const item = items[page];
    const { size: itemSize, known: hasKnownSize } = getItemSize(item);
    const fit = fitWithin(itemSize, box);
    const settled = clamp(s.t, 0, 1);

    if (backdropRef.current) {
      backdropRef.current.style.opacity = String(clamp(settled * s.fade, 0, 1));
    }

    if (controlsRef.current) {
      controlsRef.current.style.opacity = String(clamp(settled * s.fade, 0, 1));
    }

    if (chromeRef.current) {
      const chromeOpacity = clamp(s.chrome * settled * s.fade, 0, 1);
      chromeRef.current.style.opacity = String(chromeOpacity);
      if (captionRef.current) {
        captionRef.current.style.pointerEvents =
          chromeOpacity > 0.5 && openRef.current ? 'auto' : 'none';
      }
    }

    if (stripRef.current) {
      stripRef.current.style.transform = `translate3d(${s.pagerX}px, 0, 0)`;
    }

    const frame = activeFrameRef.current;
    if (frame) {
      const from = s.origin;
      const flies = from !== null && !reduced;
      const rect = flies ? lerpRect(from, fit, s.t) : fit;
      const visualScale = s.scale * s.shrink * (flies ? 1 : lerp(0.92, 1, settled));
      const corner = flies ? lerp(s.originRadius, cornerRadius, s.t) : cornerRadius;
      const picture = activePictureRef.current;

      if (hasKnownSize && fit.width > 0 && fit.height > 0) {
        const prev = lastFrameLayoutRef.current;
        if (
          !prev ||
          prev.node !== frame ||
          prev.x !== fit.x ||
          prev.y !== fit.y ||
          prev.width !== fit.width ||
          prev.height !== fit.height
        ) {
          frame.style.left = `${fit.x}px`;
          frame.style.top = `${fit.y}px`;
          frame.style.width = `${Math.max(fit.width, 1)}px`;
          frame.style.height = `${Math.max(fit.height, 1)}px`;
          if (picture) {
            const cover = coverSize(itemSize, fit);
            picture.style.left = `${(fit.width - cover.width) / 2}px`;
            picture.style.top = `${(fit.height - cover.height) / 2}px`;
            picture.style.width = `${Math.max(cover.width, 1)}px`;
            picture.style.height = `${Math.max(cover.height, 1)}px`;
          }
          lastFrameLayoutRef.current = {
            node: frame,
            x: fit.x,
            y: fit.y,
            width: fit.width,
            height: fit.height,
          };
        }

        const flightScale = flies
          ? Math.max(rect.width / fit.width, rect.height / fit.height, 0.01)
          : 1;
        const totalScale = visualScale * flightScale;
        const flightTx = flies ? rect.x + rect.width / 2 - (fit.x + fit.width / 2) : 0;
        const flightTy = flies ? rect.y + rect.height / 2 - (fit.y + fit.height / 2) : 0;
        const localRadius = Math.max(0, corner) / Math.max(totalScale, 0.01);
        const insetX = flies ? Math.max(0, (fit.width - rect.width / flightScale) / 2) : 0;
        const insetY = flies ? Math.max(0, (fit.height - rect.height / flightScale) / 2) : 0;

        frame.style.opacity = String(flies ? 1 : settled);
        frame.style.transform = `translate3d(${s.tx + s.dragX + flightTx}px, ${s.ty + s.dragY + flightTy}px, 0) scale(${totalScale})`;
        if (insetX > 0.25 || insetY > 0.25) {
          frame.style.borderRadius = '0px';
          frame.style.clipPath = `inset(${insetY}px ${insetX}px round ${localRadius}px)`;
        } else {
          frame.style.clipPath = '';
          frame.style.borderRadius = `${localRadius}px`;
        }
      } else {
        lastFrameLayoutRef.current = null;
        frame.style.clipPath = '';
        frame.style.left = `${rect.x}px`;
        frame.style.top = `${rect.y}px`;
        frame.style.width = `${Math.max(rect.width, 1)}px`;
        frame.style.height = `${Math.max(rect.height, 1)}px`;
        frame.style.borderRadius = `${Math.max(0, corner) / Math.max(visualScale, 0.01)}px`;
        frame.style.opacity = String(flies ? 1 : settled);
        frame.style.transform = `translate3d(${s.tx + s.dragX}px, ${s.ty + s.dragY}px, 0) scale(${visualScale})`;

        if (picture) {
          picture.style.left = '0px';
          picture.style.top = '0px';
          picture.style.width = `${Math.max(rect.width, 1)}px`;
          picture.style.height = `${Math.max(rect.height, 1)}px`;
        }
      }
    }
  }, [items, page, box, cornerRadius, getItemSize, reduced]);

  const applyFrameStylesRef = useRef(applyFrameStyles);
  const getItemSizeRef = useRef(getItemSize);
  const layoutRef = useRef({ page, pageWidth, sign, reduced, currentItem, box, viewport });
  layoutRef.current = { page, pageWidth, sign, reduced, currentItem, box, viewport };

  const animateChrome = useCallback(
    (to: number, duration = 0.18, delay = 0) => {
      stopChromeAnim();
      const s = stateRef.current;
      if (layoutRef.current.reduced) {
        s.chrome = to;
        applyFrameStylesRef.current();
        return;
      }
      const start = s.chrome;
      const ctrl = animate(start, to, {
        duration,
        delay,
        ease: 'easeOut',
        onUpdate: (v) => {
          s.chrome = v;
          applyFrameStylesRef.current();
        },
        onComplete: () => {
          if (chromeAnimRef.current === ctrl) chromeAnimRef.current = null;
          s.chrome = to;
          applyFrameStylesRef.current();
        },
      });
      chromeAnimRef.current = ctrl;
    },
    [stopChromeAnim],
  );

  useEffect(() => {
    const onResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useIsomorphicLayoutEffect(() => {
    applyFrameStylesRef.current = applyFrameStyles;
    getItemSizeRef.current = getItemSize;
    applyFrameStyles();
  }, [applyFrameStyles, getItemSize]);

  // Reset zoom and animate pager ONLY when the active page index changes
  const prevPageRef = useRef(page);
  useEffect(() => {
    if (prevPageRef.current === page) return;
    prevPageRef.current = page;

    const { pageWidth: pw, sign: sg, reduced: red } = layoutRef.current;
    const target = -page * pw * sg;
    const s = stateRef.current;
    if (s.phase === 'opening') {
      stopFlightAnim();
      s.t = 1;
      s.phase = 'open';
      s.origin = null;
    }
    stopZoomAnim();
    stopPagerAnim();
    s.scale = 1;
    s.targetScale = 1;
    s.tx = 0;
    s.ty = 0;
    setIsZoomed(false);
    setZoomPercent(100);
    setIsPanning(false);
    if (s.chromeOn) {
      animateChrome(1, 0.18);
    }

    if (red) {
      s.pagerX = target;
      applyFrameStylesRef.current();
      return;
    }

    const ctrl = animate(s.pagerX, target, {
      ...SETTLE_SPRING,
      onUpdate: (v) => {
        s.pagerX = v;
        applyFrameStylesRef.current();
      },
      onComplete: () => {
        if (pagerAnimRef.current === ctrl) pagerAnimRef.current = null;
        s.pagerX = target;
        applyFrameStylesRef.current();
      },
    });
    pagerAnimRef.current = ctrl;
  }, [page, stopFlightAnim, stopZoomAnim, stopPagerAnim, animateChrome]);

  // Snap pager offset and re-clamp pan bounds on viewport resize without wiping zoom
  useEffect(() => {
    const s = stateRef.current;
    stopPagerAnim();
    s.pagerX = -layoutRef.current.page * pageWidth * sign;
    const { currentItem: item, box: bx, viewport: vp } = layoutRef.current;
    const fit = fitWithin(getItemSizeRef.current(item).size, bx);
    const rangeX = panRange(fit.x, fit.width, s.scale, vp.width);
    const rangeY = panRange(fit.y, fit.height, s.scale, vp.height);
    s.tx = clamp(s.tx, rangeX.min, rangeX.max);
    s.ty = clamp(s.ty, rangeY.min, rangeY.max);
    applyFrameStylesRef.current();
  }, [pageWidth, sign, stopPagerAnim]);

  // Keep hiddenId synced with active page while open
  useEffect(() => {
    if (!open) return;
    onShow(currentItem?.id ?? null);
  }, [open, currentItem?.id, onShow]);

  // Close safely if the gallery becomes empty while open
  useEffect(() => {
    if (open && count === 0) {
      onRequestClose();
    }
  }, [open, count, onRequestClose]);

  // Cleanup pending timers and animations on unmount (and StrictMode dev remount)
  useIsomorphicLayoutEffect(() => {
    const pointerState = pointerStateRef.current;
    return () => {
      if (pointerState.tapTimer !== null) {
        window.clearTimeout(pointerState.tapTimer);
        pointerState.tapTimer = null;
      }
      prevOpenRef.current = null;
      stopAllAnims();
    };
  }, [stopAllAnims]);

  // Open & Close flight lifecycle
  useIsomorphicLayoutEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = open;
    const s = stateRef.current;

    const restoreFocus = () => {
      const prev = prevFocusRef.current;
      prevFocusRef.current = null;
      if (prev && prev.isConnected) {
        prev.focus({ preventScroll: true });
      }
    };

    if (open && wasOpen !== true) {
      prevFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      stopAllAnims();
      setIsZoomed(false);
      setZoomPercent(100);
      setIsPanning(false);
      s.phase = 'opening';
      s.scale = 1;
      s.targetScale = 1;
      s.tx = 0;
      s.ty = 0;
      s.dragX = 0;
      s.dragY = 0;
      s.shrink = 1;
      s.fade = 1;
      s.chrome = 0;
      s.chromeOn = true;
      s.pagerX = -page * pageWidth * sign;
      prevPageRef.current = page;

      const triggerRect = currentItem?.getRect() ?? null;
      const inView =
        triggerRect !== null &&
        triggerRect.y + triggerRect.height > 0 &&
        triggerRect.y < viewport.height &&
        triggerRect.x + triggerRect.width > 0 &&
        triggerRect.x < viewport.width;
      s.origin = inView ? triggerRect : null;
      s.originRadius = currentItem?.radius ?? 12;
      s.t = 0;
      onShow(currentItem?.id ?? null);
      applyFrameStylesRef.current();
      surfaceRef.current?.focus({ preventScroll: true });

      if (reduced) {
        s.t = 1;
        s.chrome = 1;
        s.phase = 'open';
        applyFrameStylesRef.current();
        return;
      }

      const ctrl = animate(0, 1, {
        ...OPEN_SPRING,
        onUpdate: (v) => {
          s.t = v;
          applyFrameStylesRef.current();
        },
        onComplete: () => {
          if (flightAnimRef.current === ctrl) flightAnimRef.current = null;
          s.t = 1;
          s.phase = 'open';
          applyFrameStylesRef.current();
        },
      });
      flightAnimRef.current = ctrl;
      animateChrome(1, 0.2, 0.12);
    } else if (!open && wasOpen === true) {
      stopAllAnims();
      setIsPanning(false);
      s.phase = 'closing';

      const triggerRect = currentItem?.getRect() ?? null;
      const inView =
        triggerRect !== null &&
        triggerRect.y + triggerRect.height > 0 &&
        triggerRect.y < viewport.height &&
        triggerRect.x + triggerRect.width > 0 &&
        triggerRect.x < viewport.width;
      s.origin = inView ? triggerRect : null;
      s.originRadius = currentItem?.radius ?? 12;

      if (reduced) {
        s.chrome = 0;
        restoreFocus();
        onExited();
        return;
      }

      animateChrome(0, 0.1);

      const startT = s.t;
      const startScale = s.scale;
      const startTx = s.tx;
      const startTy = s.ty;
      const startDragX = s.dragX;
      const startDragY = s.dragY;
      const startShrink = s.shrink;

      const ctrl = animate(1, 0, {
        ...CLOSE_TRANSITION,
        onUpdate: (v) => {
          s.t = startT * v;
          s.scale = lerp(1, startScale, v);
          s.tx = startTx * v;
          s.ty = startTy * v;
          s.dragX = startDragX * v;
          s.dragY = startDragY * v;
          s.shrink = lerp(1, startShrink, v);
          applyFrameStylesRef.current();
        },
        onComplete: () => {
          if (flightAnimRef.current === ctrl) flightAnimRef.current = null;
          s.t = 0;
          applyFrameStylesRef.current();
          restoreFocus();
          onExited();
        },
      });
      flightAnimRef.current = ctrl;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Zoom helper anchored to a focal point relative to the viewport centre
  const animateZoomTo = useCallback(
    (targetScale: number, focalX = 0, focalY = 0) => {
      stopZoomAnim();
      const s = stateRef.current;
      const nextScale = clamp(targetScale, 1, maxScale);
      s.targetScale = nextScale;
      syncZoomFlag(nextScale);

      const fit = fitWithin(getItemSize(currentItem).size, box);
      const rawTx =
        nextScale <= 1.001
          ? 0
          : focalTranslation(focalX, focalX - s.tx, s.scale, nextScale);
      const rawTy =
        nextScale <= 1.001
          ? 0
          : focalTranslation(focalY, focalY - s.ty, s.scale, nextScale);
      const rangeX = panRange(fit.x, fit.width, nextScale, viewport.width);
      const rangeY = panRange(fit.y, fit.height, nextScale, viewport.height);
      const targetTx = clamp(rawTx, rangeX.min, rangeX.max);
      const targetTy = clamp(rawTy, rangeY.min, rangeY.max);

      if (nextScale > 1.01) {
        animateChrome(0, 0.12);
      } else {
        animateChrome(s.chromeOn ? 1 : 0, 0.18);
      }

      if (reduced) {
        s.scale = nextScale;
        s.tx = targetTx;
        s.ty = targetTy;
        applyFrameStyles();
        return;
      }

      const startScale = s.scale;
      const startTx = s.tx;
      const startTy = s.ty;
      const ctrl = animate(0, 1, {
        ...SETTLE_SPRING,
        onUpdate: (v) => {
          s.scale = lerp(startScale, nextScale, v);
          s.tx = lerp(startTx, targetTx, v);
          s.ty = lerp(startTy, targetTy, v);
          applyFrameStyles();
        },
        onComplete: () => {
          if (zoomAnimRef.current === ctrl) zoomAnimRef.current = null;
          s.scale = nextScale;
          s.tx = targetTx;
          s.ty = targetTy;
          applyFrameStyles();
        },
      });
      zoomAnimRef.current = ctrl;
    },
    [
      box,
      currentItem,
      getItemSize,
      maxScale,
      reduced,
      viewport.height,
      viewport.width,
      applyFrameStyles,
      stopZoomAnim,
      syncZoomFlag,
      animateChrome,
    ],
  );

  // Wheel zoom (non-passive so page scroll is locked while viewer is open)
  useEffect(() => {
    const node = surfaceRef.current;
    if (!node || !open) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (stateRef.current.phase !== 'open' && stateRef.current.phase !== 'opening') return;

      stopZoomAnim();
      const s = stateRef.current;
      const delta = normalizeWheelDelta(e.deltaY, e.deltaMode);
      const sensitivity = e.ctrlKey ? 0.01 : 0.0018;
      const factor = Math.exp(-delta * sensitivity);
      const nextScale = clamp(s.scale * factor, 1, maxScale);
      s.targetScale = nextScale;
      if (
        Math.abs(nextScale - s.scale) < 0.0005 &&
        (nextScale > 1.001 || (s.tx === 0 && s.ty === 0))
      ) {
        return;
      }

      const fit = fitWithin(getItemSize(currentItem).size, box);
      const fx = e.clientX - (fit.x + fit.width / 2);
      const fy = e.clientY - (fit.y + fit.height / 2);

      const nextTx =
        nextScale <= 1.001 ? 0 : focalTranslation(fx, fx - s.tx, s.scale, nextScale);
      const nextTy =
        nextScale <= 1.001 ? 0 : focalTranslation(fy, fy - s.ty, s.scale, nextScale);

      const rangeX = panRange(fit.x, fit.width, nextScale, viewport.width);
      const rangeY = panRange(fit.y, fit.height, nextScale, viewport.height);

      const wasZoomed = s.scale > 1.01;
      const nowZoomed = nextScale > 1.01;
      if (nowZoomed && !wasZoomed) {
        animateChrome(0, 0.12);
      } else if (!nowZoomed && wasZoomed) {
        animateChrome(s.chromeOn ? 1 : 0, 0.18);
      }

      s.scale = nextScale;
      s.tx = clamp(nextTx, rangeX.min, rangeX.max);
      s.ty = clamp(nextTy, rangeY.min, rangeY.max);
      syncZoomFlag(nextScale);
      applyFrameStyles();
    };

    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, [
    open,
    maxScale,
    box,
    currentItem,
    getItemSize,
    viewport.width,
    viewport.height,
    applyFrameStyles,
    stopZoomAnim,
    syncZoomFlag,
    animateChrome,
  ]);

  // Keyboard navigation & Escape close (capture phase to isolate from underlying decks/shell)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onRequestClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        const delta = sign === 1 ? -1 : 1;
        onIndexChange(clamp(page + delta, 0, Math.max(0, count - 1)));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        const delta = sign === 1 ? 1 : -1;
        onIndexChange(clamp(page + delta, 0, Math.max(0, count - 1)));
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        animateZoomTo(stateRef.current.targetScale + 0.5);
      } else if (e.key === '-') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        animateZoomTo(stateRef.current.targetScale - 0.5);
      } else if (e.key === '0') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        animateZoomTo(1);
      } else if (
        e.key === ' ' ||
        e.key === 'PageUp' ||
        e.key === 'PageDown' ||
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown'
      ) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onRequestClose, onIndexChange, page, count, sign, animateZoomTo]);

  // Pointer gestures: pan, swipe page, drag-to-dismiss, pinch, single/double tap
  const pointerStateRef = useRef<{
    active: Map<number, { x: number; y: number }>;
    primaryId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    vx: number;
    vy: number;
    intent: DragIntent | 'pan' | null;
    startTx: number;
    startTy: number;
    startPagerX: number;
    pinchStartDist: number;
    pinchStartScale: number;
    lastTapAt: number;
    tapTimer: number | null;
  }>({
    active: new Map(),
    primaryId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    vx: 0,
    vy: 0,
    intent: null,
    startTx: 0,
    startTy: 0,
    startPagerX: 0,
    pinchStartDist: 0,
    pinchStartScale: 1,
    lastTapAt: 0,
    tapTimer: null,
  });

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!open || stateRef.current.phase === 'closing') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('[data-viewer-chrome]')) return;

    const p = pointerStateRef.current;
    const s = stateRef.current;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore synthetic or detached-node capture errors
    }
    p.active.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (p.active.size === 1) {
      p.primaryId = e.pointerId;
      p.startX = e.clientX;
      p.startY = e.clientY;
      p.lastX = e.clientX;
      p.lastY = e.clientY;
      p.lastTime = performance.now();
      p.vx = 0;
      p.vy = 0;
      p.intent = null;
      p.startTx = s.tx;
      p.startTy = s.ty;
      p.startPagerX = s.pagerX;
    } else if (p.active.size === 2) {
      stopZoomAnim();
      s.targetScale = s.scale;
      setIsPanning(false);
      animateChrome(0, 0.12);
      const pts = [...p.active.values()];
      p.pinchStartDist = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
      p.pinchStartScale = s.scale;
      p.intent = null;
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = pointerStateRef.current;
    if (!p.active.has(e.pointerId)) return;
    p.active.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const s = stateRef.current;
    const fit = fitWithin(getItemSize(currentItem).size, box);

    if (p.active.size === 2 && p.pinchStartDist > 0) {
      const pts = [...p.active.values()];
      const dist = Math.hypot(pts[1]!.x - pts[0]!.x, pts[1]!.y - pts[0]!.y);
      const nextScale = rubberBandClamp(
        p.pinchStartScale * (dist / p.pinchStartDist),
        1,
        maxScale,
        maxScale,
      );
      const midX = (pts[0]!.x + pts[1]!.x) / 2 - (fit.x + fit.width / 2);
      const midY = (pts[0]!.y + pts[1]!.y) / 2 - (fit.y + fit.height / 2);
      const prevScale = s.scale;
      s.scale = nextScale;
      s.targetScale = nextScale;
      s.tx = focalTranslation(midX, midX - s.tx, prevScale, nextScale);
      s.ty = focalTranslation(midY, midY - s.ty, prevScale, nextScale);
      syncZoomFlag(nextScale);
      applyFrameStyles();
      return;
    }

    if (e.pointerId !== p.primaryId || p.active.size !== 1) return;

    let dx = e.clientX - p.startX;
    let dy = e.clientY - p.startY;
    const now = performance.now();
    const dt = Math.max(1, now - p.lastTime);
    p.vx = ((e.clientX - p.lastX) / dt) * 1000;
    p.vy = ((e.clientY - p.lastY) / dt) * 1000;
    p.lastX = e.clientX;
    p.lastY = e.clientY;
    p.lastTime = now;

    if (p.intent === null && Math.hypot(dx, dy) > 8) {
      if (s.scale > 1.01) {
        stopZoomAnim();
        s.targetScale = s.scale;
        p.intent = 'pan';
        p.startTx = s.tx;
        p.startTy = s.ty;
        p.startX = e.clientX;
        p.startY = e.clientY;
        dx = 0;
        dy = 0;
        setIsPanning(true);
      } else {
        const decided = dragIntent(dx, dy, count);
        if (decided !== 'undecided') {
          p.intent = decided;
          if (decided === 'page') {
            stopPagerAnim();
            p.startPagerX = s.pagerX;
            p.startX = e.clientX;
            dx = 0;
          } else if (decided === 'dismiss') {
            stopZoomAnim();
            animateChrome(0, 0.12);
          }
        }
      }
    }

    if (p.intent === 'pan') {
      const rangeX = panRange(fit.x, fit.width, s.scale, viewport.width);
      const rangeY = panRange(fit.y, fit.height, s.scale, viewport.height);
      s.tx = rubberBandClamp(p.startTx + dx, rangeX.min, rangeX.max, viewport.width);
      s.ty = rubberBandClamp(p.startTy + dy, rangeY.min, rangeY.max, viewport.height);
      applyFrameStyles();
    } else if (p.intent === 'page') {
      const minX = Math.min(0, -(count - 1) * pageWidth * sign);
      const maxX = Math.max(0, -(count - 1) * pageWidth * sign);
      s.pagerX = rubberBandClamp(p.startPagerX + dx, minX, maxX, viewport.width);
      applyFrameStyles();
    } else if (p.intent === 'dismiss') {
      s.dragX = dx;
      s.dragY = dy;
      s.shrink = dragScale(dy, viewport.height);
      s.fade = dragFade(dy, viewport.height);
      applyFrameStyles();
    }
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = pointerStateRef.current;
    const wasPinching = p.active.size === 2;
    p.active.delete(e.pointerId);

    if (wasPinching && p.active.size === 1) {
      p.pinchStartDist = 0;
      const s = stateRef.current;
      const target = clamp(s.scale, 1, maxScale);
      const fit = fitWithin(getItemSize(currentItem).size, box);
      const rangeX = panRange(fit.x, fit.width, target, viewport.width);
      const rangeY = panRange(fit.y, fit.height, target, viewport.height);
      const nextTx = target <= 1.01 ? 0 : clamp(s.tx, rangeX.min, rangeX.max);
      const nextTy = target <= 1.01 ? 0 : clamp(s.ty, rangeY.min, rangeY.max);
      const finalScale = target <= 1.01 ? 1 : target;
      s.targetScale = finalScale;
      syncZoomFlag(finalScale);
      if (finalScale <= 1.01) {
        animateChrome(s.chromeOn ? 1 : 0, 0.18);
      }
      stopZoomAnim();
      const startScale = s.scale;
      const startTx = s.tx;
      const startTy = s.ty;
      const ctrl = animate(0, 1, {
        ...SETTLE_SPRING,
        onUpdate: (v) => {
          s.scale = lerp(startScale, finalScale, v);
          s.tx = lerp(startTx, nextTx, v);
          s.ty = lerp(startTy, nextTy, v);
          applyFrameStyles();
        },
        onComplete: () => {
          if (zoomAnimRef.current === ctrl) zoomAnimRef.current = null;
          s.scale = finalScale;
          s.tx = nextTx;
          s.ty = nextTy;
          applyFrameStyles();
        },
      });
      zoomAnimRef.current = ctrl;
      return;
    }

    if (p.active.size > 0 || e.pointerId !== p.primaryId) return;
    p.primaryId = null;

    if (!currentItem) {
      p.intent = null;
      onRequestClose();
      return;
    }

    const s = stateRef.current;
    const dx = e.clientX - p.startX;
    const dy = e.clientY - p.startY;
    const moved = Math.hypot(dx, dy);

    if (p.intent === 'pan') {
      setIsPanning(false);
      stopZoomAnim();
      const fit = fitWithin(getItemSize(currentItem).size, box);
      const rangeX = panRange(fit.x, fit.width, s.scale, viewport.width);
      const rangeY = panRange(fit.y, fit.height, s.scale, viewport.height);
      const targetTx = clamp(s.tx, rangeX.min, rangeX.max);
      const targetTy = clamp(s.ty, rangeY.min, rangeY.max);
      const startTx = s.tx;
      const startTy = s.ty;
      const ctrl = animate(0, 1, {
        ...SETTLE_SPRING,
        onUpdate: (v) => {
          s.tx = lerp(startTx, targetTx, v);
          s.ty = lerp(startTy, targetTy, v);
          applyFrameStyles();
        },
        onComplete: () => {
          if (zoomAnimRef.current === ctrl) zoomAnimRef.current = null;
          s.tx = targetTx;
          s.ty = targetTy;
          applyFrameStyles();
        },
      });
      zoomAnimRef.current = ctrl;
      p.intent = null;
      return;
    }

    if (p.intent === 'page') {
      stopPagerAnim();
      const next = snapPage(s.pagerX * sign, p.vx * sign, page, count, pageWidth);
      if (next !== page) {
        onIndexChange(next);
      } else {
        const target = -page * pageWidth * sign;
        const startX = s.pagerX;
        const ctrl = animate(startX, target, {
          ...SETTLE_SPRING,
          onUpdate: (v) => {
            s.pagerX = v;
            applyFrameStyles();
          },
          onComplete: () => {
            if (pagerAnimRef.current === ctrl) pagerAnimRef.current = null;
            s.pagerX = target;
            applyFrameStyles();
          },
        });
        pagerAnimRef.current = ctrl;
      }
      p.intent = null;
      return;
    }

    if (p.intent === 'dismiss') {
      if (shouldDismiss(s.dragY, p.vy)) {
        p.intent = null;
        onRequestClose();
      } else {
        stopZoomAnim();
        animateChrome(s.chromeOn ? 1 : 0, 0.18);
        const startX = s.dragX;
        const startY = s.dragY;
        const startShrink = s.shrink;
        const startFade = s.fade;
        const ctrl = animate(0, 1, {
          ...SETTLE_SPRING,
          onUpdate: (v) => {
            s.dragX = lerp(startX, 0, v);
            s.dragY = lerp(startY, 0, v);
            s.shrink = lerp(startShrink, 1, v);
            s.fade = lerp(startFade, 1, v);
            applyFrameStyles();
          },
          onComplete: () => {
            if (zoomAnimRef.current === ctrl) zoomAnimRef.current = null;
            s.dragX = 0;
            s.dragY = 0;
            s.shrink = 1;
            s.fade = 1;
            applyFrameStyles();
          },
        });
        zoomAnimRef.current = ctrl;
        p.intent = null;
      }
      return;
    }

    p.intent = null;

    // Tap / double-tap handling (travel < 10px)
    if (moved < 10) {
      const fit = fitWithin(getItemSize(currentItem).size, box);
      const onImage = hitsRect(e.clientX, e.clientY, fit, s.scale, s.tx, s.ty);
      if (!onImage) {
        onRequestClose();
        return;
      }

      const now = performance.now();
      if (now - p.lastTapAt < 250) {
        if (p.tapTimer !== null) {
          window.clearTimeout(p.tapTimer);
          p.tapTimer = null;
        }
        p.lastTapAt = 0;
        const target = s.targetScale > 1.01 ? 1 : Math.min(doubleTapScale, maxScale);
        animateZoomTo(
          target,
          e.clientX - (fit.x + fit.width / 2),
          e.clientY - (fit.y + fit.height / 2),
        );
      } else {
        p.lastTapAt = now;
        p.tapTimer = window.setTimeout(() => {
          p.tapTimer = null;
          const nextVisible = s.chrome < 0.5;
          s.chromeOn = nextVisible;
          animateChrome(nextVisible ? 1 : 0, 0.18);
        }, 250);
      }
    }
  };

  const onPointerCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = pointerStateRef.current;
    if (p.active.size >= 2) {
      p.pinchStartDist = 0;
    }
    p.active.delete(e.pointerId);
    if (e.pointerId !== p.primaryId && p.active.size > 0) return;

    p.primaryId = null;
    const intent = p.intent;
    p.intent = null;
    setIsPanning(false);

    const s = stateRef.current;
    if (intent === 'dismiss') {
      stopZoomAnim();
      animateChrome(s.chromeOn ? 1 : 0, 0.18);
      const startX = s.dragX;
      const startY = s.dragY;
      const startShrink = s.shrink;
      const startFade = s.fade;
      const ctrl = animate(0, 1, {
        ...SETTLE_SPRING,
        onUpdate: (v) => {
          s.dragX = lerp(startX, 0, v);
          s.dragY = lerp(startY, 0, v);
          s.shrink = lerp(startShrink, 1, v);
          s.fade = lerp(startFade, 1, v);
          applyFrameStyles();
        },
        onComplete: () => {
          if (zoomAnimRef.current === ctrl) zoomAnimRef.current = null;
          s.dragX = 0;
          s.dragY = 0;
          s.shrink = 1;
          s.fade = 1;
          applyFrameStyles();
        },
      });
      zoomAnimRef.current = ctrl;
    } else if (intent === 'page') {
      stopPagerAnim();
      const target = -page * pageWidth * sign;
      const startX = s.pagerX;
      const ctrl = animate(startX, target, {
        ...SETTLE_SPRING,
        onUpdate: (v) => {
          s.pagerX = v;
          applyFrameStyles();
        },
        onComplete: () => {
          if (pagerAnimRef.current === ctrl) pagerAnimRef.current = null;
          s.pagerX = target;
          applyFrameStyles();
        },
      });
      pagerAnimRef.current = ctrl;
    }
  };

  const recordNaturalSize = useCallback((id: string, img: HTMLImageElement) => {
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      setNaturalSizes((prev) => {
        const cur = prev[id];
        if (cur && cur.width === img.naturalWidth && cur.height === img.naturalHeight) {
          return prev;
        }
        return {
          ...prev,
          [id]: { width: img.naturalWidth, height: img.naturalHeight },
        };
      });
    }
  }, []);

  const visiblePages = items
    .map((entry, at) => ({ entry, at }))
    .filter(({ at }) => Math.abs(at - page) <= 1);

  return (
    <div
      ref={surfaceRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={currentItem?.alt || 'Trình xem ảnh'}
      data-slot="image-viewer"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      className={cn(
        'fixed inset-0 z-[100] overflow-hidden select-none touch-none outline-none pointer-events-auto',
        isZoomed ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default',
      )}
    >
      {/* Blurred / Dimmed Scrim */}
      <div
        ref={backdropRef}
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 transition-none will-change-[opacity]',
          blur ? 'bg-black/60 backdrop-blur-2xl' : 'bg-black/80',
        )}
      />

      {/* Horizontal Gallery Pager Strip */}
      <div
        ref={stripRef}
        className="pointer-events-none absolute inset-0"
      >
        {visiblePages.map(({ entry: item, at: idx }) => {
          const left = idx * pageWidth * sign;
          const isCurrent = idx === page;
          const { size: itemSize, known: hasKnownSize } = getItemSize(item);
          const fit = fitWithin(itemSize, box);
          const hasFull = Boolean(item.fullSrc && item.fullSrc !== item.src);
          const fullLoaded = Boolean(fullLoadedIds[item.id]);

          return (
            <div
              key={item.id}
              className={isCurrent ? undefined : 'overflow-hidden'}
              style={{
                position: 'absolute',
                left,
                top: 0,
                width: viewport.width,
                height: viewport.height,
              }}
            >
              <div
                ref={isCurrent ? activeFrameRef : undefined}
                style={
                  isCurrent
                    ? undefined
                    : {
                      position: 'absolute',
                      left: fit.x,
                      top: fit.y,
                      width: fit.width,
                      height: fit.height,
                      borderRadius: cornerRadius,
                      transform: 'translate3d(0px, 0px, 0px) scale(1)',
                      opacity: 1,
                    }
                }
                className="absolute overflow-hidden will-change-[transform,clip-path,opacity]"
              >
                <div
                  ref={isCurrent ? activePictureRef : undefined}
                  style={
                    isCurrent
                      ? undefined
                      : {
                          position: 'absolute',
                          left: 0,
                          top: 0,
                          width: fit.width,
                          height: fit.height,
                        }
                  }
                  className="absolute"
                >
                  <img
                    ref={(img) => {
                      if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
                        recordNaturalSize(item.id, img);
                      }
                    }}
                    src={item.src}
                    alt={item.alt ?? ''}
                    draggable={false}
                    onLoad={(ev) => recordNaturalSize(item.id, ev.currentTarget)}
                    className={cn(
                      'size-full block pointer-events-none',
                      hasKnownSize ? 'object-cover' : 'object-contain',
                    )}
                  />
                  {hasFull && (
                    <img
                      src={item.fullSrc}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      onLoad={(ev) => {
                        setFullLoadedIds((prev) => (prev[item.id] ? prev : { ...prev, [item.id]: true }));
                        recordNaturalSize(item.id, ev.currentTarget);
                      }}
                      style={{ opacity: fullLoaded ? 1 : 0 }}
                      className={cn(
                        'absolute inset-0 size-full block pointer-events-none transition-opacity duration-200',
                        hasKnownSize ? 'object-cover' : 'object-contain',
                      )}
                    />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Persistent Top Controls & Side Gallery Navigation */}
      <div
        ref={controlsRef}
        className="pointer-events-none absolute inset-0"
      >
        <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-3">
          {showClose ? (
            <button
              type="button"
              data-viewer-chrome=""
              onClick={onRequestClose}
              aria-label={closeLabel}
              className={cn(
                'inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-background/85 text-foreground backdrop-blur-md hover:bg-background transition-colors cursor-pointer',
                open ? 'pointer-events-auto' : 'pointer-events-none',
              )}
            >
              <XIcon className="size-[18px]" />
            </button>
          ) : (
            <div className="size-10 shrink-0" />
          )}

          {count > 1 ? (
            <div
              data-viewer-chrome=""
              className={cn(
                'rounded-full border border-border-subtle bg-background/85 px-3 py-1.5 text-xs sm:text-sm font-mono font-medium tabular-nums text-foreground backdrop-blur-md',
                open ? 'pointer-events-auto' : 'pointer-events-none',
              )}
            >
              {`${page + 1} / ${count}`}
            </div>
          ) : (
            <div />
          )}

          <div
            data-viewer-chrome=""
            className={cn(
              'inline-flex items-center gap-0.5 rounded-full border border-border-subtle bg-background/85 p-1 text-foreground backdrop-blur-md',
              open ? 'pointer-events-auto' : 'pointer-events-none',
            )}
          >
            <button
              type="button"
              onClick={() => animateZoomTo(stateRef.current.targetScale - 0.5)}
              disabled={zoomPercent <= 100}
              aria-label="Thu nhỏ"
              className="inline-flex size-8 items-center justify-center rounded-full text-foreground hover:bg-muted/80 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <ZoomOutIcon className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => animateZoomTo(1)}
              disabled={zoomPercent <= 100}
              aria-label="Đặt lại tỷ lệ 100%"
              className="inline-flex h-8 items-center gap-1 rounded-full px-2 font-mono text-xs tabular-nums text-foreground hover:bg-muted/80 disabled:opacity-70 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              {zoomPercent > 100 && <RotateCcwIcon className="size-3" />}
              <span>{`${zoomPercent}%`}</span>
            </button>
            <button
              type="button"
              onClick={() => animateZoomTo(stateRef.current.targetScale + 0.5)}
              disabled={zoomPercent >= Math.round(maxScale * 100)}
              aria-label="Phóng to"
              className="inline-flex size-8 items-center justify-center rounded-full text-foreground hover:bg-muted/80 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <ZoomInIcon className="size-4" />
            </button>
          </div>
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              data-viewer-chrome=""
              onClick={() => {
                const delta = sign === 1 ? -1 : 1;
                onIndexChange(clamp(page + delta, 0, count - 1));
              }}
              disabled={sign === 1 ? page <= 0 : page >= count - 1}
              aria-label="Ảnh trước"
              className={cn(
                'absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 inline-flex size-10 items-center justify-center rounded-full border border-border-subtle bg-background/85 text-foreground backdrop-blur-md hover:bg-background disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer',
                open ? 'pointer-events-auto' : 'pointer-events-none',
              )}
            >
              <ChevronLeftIcon className="size-5" />
            </button>

            <button
              type="button"
              data-viewer-chrome=""
              onClick={() => {
                const delta = sign === 1 ? 1 : -1;
                onIndexChange(clamp(page + delta, 0, count - 1));
              }}
              disabled={sign === 1 ? page >= count - 1 : page <= 0}
              aria-label="Ảnh tiếp theo"
              className={cn(
                'absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 inline-flex size-10 items-center justify-center rounded-full border border-border-subtle bg-background/85 text-foreground backdrop-blur-md hover:bg-background disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer',
                open ? 'pointer-events-auto' : 'pointer-events-none',
              )}
            >
              <ChevronRightIcon className="size-5" />
            </button>
          </>
        )}
      </div>

      {/* Auto-hiding Caption Chrome */}
      <div
        ref={chromeRef}
        className="pointer-events-none absolute inset-0"
      >
        {hasCaption ? (
          <div
            ref={captionRef}
            data-viewer-chrome=""
            className="absolute inset-x-4 bottom-4 mx-auto max-w-2xl rounded-2xl border border-border-subtle bg-background/85 px-4 py-3 text-center text-sm leading-relaxed text-foreground backdrop-blur-md text-balance pointer-events-auto"
          >
            {currentItem?.caption}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export const ImageViewer = Object.assign(ImageViewerRoot, {
  Trigger: ImageViewerTrigger,
});

export { ImageViewerTrigger };
