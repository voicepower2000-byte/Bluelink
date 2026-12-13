import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Keyboard,
  Loader2,
  Maximize2,
  Minimize2,
  Monitor,
  MousePointer,
  MousePointerClick,
  PhoneOff,
  RotateCcw,
  Touchpad,
  X,
} from 'lucide-react';
import type { ControlMessage, InputMode, Language } from '../types';
import { translations } from '../i18n/translations';
import { formatSessionId } from './HostPanel';

interface RemoteViewerProps {
  language: Language;
  partnerId: string;
  remoteStream: MediaStream | null;
  dataChannelOpen: boolean;
  inputMode: InputMode;
  isKeyboardOpen: boolean;
  isFullscreen: boolean;
  onToggleInputMode: (mode: InputMode) => void;
  onToggleKeyboard: () => void;
  onSetFullscreen: (isFullscreen: boolean) => void;
  onSendControlMessage: (msg: ControlMessage) => void;
  onDisconnect: () => void;
}

const MOVE_THROTTLE_MS = 20;
const DOUBLE_TAP_WINDOW_MS = 240;
const TAP_MOVEMENT_THRESHOLD_PX = 18;
const DOUBLE_TAP_DISTANCE_PX = 32;
const TOUCHPAD_SENSITIVITY = 1.5;
const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function getNormalizedVideoCoords(
  clientX: number,
  clientY: number,
  videoEl: HTMLVideoElement | null,
): { x: number; y: number } | null {
  if (!videoEl) return null;
  const rect = videoEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;

  const videoWidth = videoEl.videoWidth || rect.width;
  const videoHeight = videoEl.videoHeight || rect.height;

  const containerRatio = rect.width / rect.height;
  const videoRatio = videoWidth / videoHeight;

  let renderedWidth = rect.width;
  let renderedHeight = rect.height;
  let offsetX = 0;
  let offsetY = 0;

  if (containerRatio > videoRatio) {
    renderedHeight = rect.height;
    renderedWidth = rect.height * videoRatio;
    offsetX = (rect.width - renderedWidth) / 2;
  } else {
    renderedWidth = rect.width;
    renderedHeight = rect.width / videoRatio;
    offsetY = (rect.height - renderedHeight) / 2;
  }

  const relX = clientX - rect.left - offsetX;
  const relY = clientY - rect.top - offsetY;

  if (relX < 0 || relX > renderedWidth || relY < 0 || relY > renderedHeight) {
    return null;
  }

  return {
    x: clamp(relX / renderedWidth, 0, 1),
    y: clamp(relY / renderedHeight, 0, 1),
  };
}

export function RemoteViewer({
  language,
  partnerId,
  remoteStream,
  dataChannelOpen,
  inputMode,
  isKeyboardOpen,
  isFullscreen,
  onToggleInputMode,
  onToggleKeyboard,
  onSetFullscreen,
  onSendControlMessage,
  onDisconnect,
}: RemoteViewerProps) {
  const t = translations[language];
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const nativeInputRef = useRef<HTMLInputElement>(null);

  const [pointerPos, setPointerPos] = useState({ x: 50, y: 50 });
  const [lastCommandLabel, setLastCommandLabel] = useState<string | null>(null);
  const [nativeText, setNativeText] = useState('');
  const [isToolbarCollapsed, setIsToolbarCollapsed] = useState(false);
  const [viewportBox, setViewportBox] = useState<{
    height: number;
    offsetTop: number;
  } | null>(null);

  const prevValueRef = useRef<string>('');
  const isComposingRef = useRef<boolean>(false);
  const isKeyboardOpenRef = useRef<boolean>(isKeyboardOpen);
  isKeyboardOpenRef.current = isKeyboardOpen;

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  zoomRef.current = zoom;
  panRef.current = pan;

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const multiTouchActiveRef = useRef(false);
  const pinchStartRef = useRef<{
    distance: number;
    midX: number;
    midY: number;
    startZoom: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  const lastNormalizedRef = useRef<{ x: number; y: number }>({ x: 0.5, y: 0.5 });
  const isPointerDownRef = useRef(false);
  const downClientRef = useRef<{ x: number; y: number; time: number }>({
    x: 0,
    y: 0,
    time: 0,
  });
  const lastTouchClientRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const pendingDeltaRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const lastFlushTimeRef = useRef<number>(0);
  const flushTimerRef = useRef<number | null>(null);

  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const pendingClickTimerRef = useRef<number | null>(null);

  const safeSendControl = useCallback(
    (msg: ControlMessage) => {
      if (!dataChannelOpen) return;
      onSendControlMessage(msg);
    },
    [dataChannelOpen, onSendControlMessage],
  );

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    if (remoteStream) {
      videoEl.srcObject = remoteStream;
      videoEl.play().catch(() => {});
    } else {
      videoEl.srcObject = null;
    }
  }, [remoteStream]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      onSetFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [onSetFullscreen]);

  useEffect(() => {
    if (!isKeyboardOpen) {
      prevValueRef.current = '';
      isComposingRef.current = false;
      setNativeText('');
      setViewportBox(null);
      return;
    }

    const vv = window.visualViewport;
    const syncViewport = () => {
      if (vv) {
        setViewportBox({
          height: Math.round(vv.height),
          offsetTop: Math.round(vv.offsetTop),
        });
      } else {
        setViewportBox({
          height: Math.round(window.innerHeight),
          offsetTop: 0,
        });
      }
    };

    syncViewport();
    vv?.addEventListener('resize', syncViewport);
    vv?.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);

    return () => {
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
    };
  }, [isKeyboardOpen]);

  useEffect(() => {
    return () => {
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
      }
      if (pendingClickTimerRef.current !== null) {
        window.clearTimeout(pendingClickTimerRef.current);
      }
    };
  }, []);

  const clampPan = useCallback((nextX: number, nextY: number, targetZoom: number) => {
    const stageEl = stageRef.current;
    if (!stageEl || targetZoom <= 1) {
      return { x: 0, y: 0 };
    }
    const rect = stageEl.getBoundingClientRect();
    const maxPanX = ((targetZoom - 1) * rect.width) / 2;
    const maxPanY = ((targetZoom - 1) * rect.height) / 2;
    return {
      x: clamp(nextX, -maxPanX, maxPanX),
      y: clamp(nextY, -maxPanY, maxPanY),
    };
  }, []);

  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const flushTouchpadDelta = useCallback(() => {
    flushTimerRef.current = null;
    const { dx, dy } = pendingDeltaRef.current;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
    pendingDeltaRef.current = { dx: 0, dy: 0 };
    lastFlushTimeRef.current = performance.now();
    safeSendControl({
      type: 'mouse_move_rel',
      dx: Math.round(dx),
      dy: Math.round(dy),
    });
  }, [safeSendControl]);

  const handleToggleFullscreen = async () => {
    if (!containerRef.current) return;

    try {
      if (!document.fullscreenElement && !isFullscreen) {
        if (containerRef.current.requestFullscreen) {
          await containerRef.current.requestFullscreen();
        }
        onSetFullscreen(true);
      } else {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
        onSetFullscreen(false);
      }
    } catch {
      onSetFullscreen(!isFullscreen);
    }
  };

  const closeKeyboard = useCallback(() => {
    nativeInputRef.current?.blur();
    prevValueRef.current = '';
    isComposingRef.current = false;
    setNativeText('');
    if (isKeyboardOpenRef.current) {
      isKeyboardOpenRef.current = false;
      onToggleKeyboard();
    }
  }, [onToggleKeyboard]);

  const handleKeyboardToggleClick = () => {
    if (isKeyboardOpenRef.current) {
      closeKeyboard();
    } else {
      isKeyboardOpenRef.current = true;
      onToggleKeyboard();
      nativeInputRef.current?.focus({ preventScroll: true });
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size >= 2) {
      multiTouchActiveRef.current = true;
      isPointerDownRef.current = false;
      pendingDeltaRef.current = { dx: 0, dy: 0 };
      if (pendingClickTimerRef.current !== null) {
        window.clearTimeout(pendingClickTimerRef.current);
        pendingClickTimerRef.current = null;
      }

      const points = Array.from(activePointersRef.current.values());
      const p1 = points[0];
      const p2 = points[1];
      const distance = Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      pinchStartRef.current = {
        distance,
        midX: (p1.x + p2.x) / 2,
        midY: (p1.y + p2.y) / 2,
        startZoom: zoomRef.current,
        startPanX: panRef.current.x,
        startPanY: panRef.current.y,
      };
      return;
    }

    if (multiTouchActiveRef.current) {
      return;
    }

    isPointerDownRef.current = true;
    downClientRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: performance.now(),
    };
    lastTouchClientRef.current = { x: e.clientX, y: e.clientY };

    if (inputMode === 'mouse') {
      const coords = getNormalizedVideoCoords(e.clientX, e.clientY, videoRef.current);
      if (coords) {
        lastNormalizedRef.current = coords;
      }
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (activePointersRef.current.size >= 2 && pinchStartRef.current) {
      const points = Array.from(activePointersRef.current.values());
      const p1 = points[0];
      const p2 = points[1];
      const currentDist = Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const currentMidX = (p1.x + p2.x) / 2;
      const currentMidY = (p1.y + p2.y) / 2;

      const start = pinchStartRef.current;
      let nextZoom = clamp(
        start.startZoom * (currentDist / start.distance),
        MIN_ZOOM,
        MAX_ZOOM,
      );

      if (nextZoom <= 1.03) {
        nextZoom = 1;
        setZoom(1);
        setPan({ x: 0, y: 0 });
        return;
      }

      const deltaMidX = currentMidX - start.midX;
      const deltaMidY = currentMidY - start.midY;
      const nextPan = clampPan(
        start.startPanX + deltaMidX,
        start.startPanY + deltaMidY,
        nextZoom,
      );

      setZoom(nextZoom);
      setPan(nextPan);
      return;
    }

    if (multiTouchActiveRef.current) {
      return;
    }

    const stageRect = e.currentTarget.getBoundingClientRect();
    if (stageRect.width > 0 && stageRect.height > 0) {
      const xPct = clamp(((e.clientX - stageRect.left) / stageRect.width) * 100, 2, 98);
      const yPct = clamp(((e.clientY - stageRect.top) / stageRect.height) * 100, 2, 98);
      setPointerPos({ x: xPct, y: yPct });
    }

    if (inputMode === 'mouse') {
      const coords = getNormalizedVideoCoords(e.clientX, e.clientY, videoRef.current);
      if (!coords) return;
      lastNormalizedRef.current = coords;

      const now = performance.now();
      if (
        (e.pointerType === 'mouse' || isPointerDownRef.current) &&
        now - lastFlushTimeRef.current >= MOVE_THROTTLE_MS
      ) {
        lastFlushTimeRef.current = now;
        safeSendControl({ type: 'mouse_move', x: coords.x, y: coords.y });
      }
      return;
    }

    if (!isPointerDownRef.current) return;

    const rawDx = (e.clientX - lastTouchClientRef.current.x) * TOUCHPAD_SENSITIVITY;
    const rawDy = (e.clientY - lastTouchClientRef.current.y) * TOUCHPAD_SENSITIVITY;
    lastTouchClientRef.current = { x: e.clientX, y: e.clientY };

    pendingDeltaRef.current.dx += rawDx;
    pendingDeltaRef.current.dy += rawDy;

    const now = performance.now();
    const elapsed = now - lastFlushTimeRef.current;
    if (elapsed >= MOVE_THROTTLE_MS) {
      flushTouchpadDelta();
    } else if (flushTimerRef.current === null) {
      flushTimerRef.current = window.setTimeout(flushTouchpadDelta, MOVE_THROTTLE_MS - elapsed);
    }
  };

  const handleStagePointerEnd = (e: React.PointerEvent<HTMLDivElement>, isCancel: boolean) => {
    activePointersRef.current.delete(e.pointerId);

    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }

    if (multiTouchActiveRef.current) {
      isPointerDownRef.current = false;
      if (activePointersRef.current.size === 0) {
        multiTouchActiveRef.current = false;
      }
      return;
    }

    if (isCancel || !isPointerDownRef.current) {
      isPointerDownRef.current = false;
      return;
    }

    isPointerDownRef.current = false;

    if (inputMode === 'touchpad') {
      flushTouchpadDelta();
    }

    const moveDist = Math.hypot(
      e.clientX - downClientRef.current.x,
      e.clientY - downClientRef.current.y,
    );
    const duration = performance.now() - downClientRef.current.time;

    if (moveDist > TAP_MOVEMENT_THRESHOLD_PX || duration > 450) {
      return;
    }

    if (e.button === 2) {
      const coords =
        inputMode === 'mouse'
          ? getNormalizedVideoCoords(e.clientX, e.clientY, videoRef.current)
          : null;
      if (inputMode === 'mouse' && !coords) return;
      safeSendControl(
        coords
          ? { type: 'mouse_click', button: 'right', x: coords.x, y: coords.y }
          : { type: 'mouse_click', button: 'right' },
      );
      setLastCommandLabel(t.viewer.rightClick);
      return;
    }

    const now = performance.now();
    const prevTap = lastTapRef.current;
    const isDoubleTap =
      prevTap !== null &&
      now - prevTap.time <= DOUBLE_TAP_WINDOW_MS &&
      Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) <= DOUBLE_TAP_DISTANCE_PX;

    if (inputMode === 'mouse') {
      const coords = getNormalizedVideoCoords(e.clientX, e.clientY, videoRef.current);
      if (!coords) return;
      lastNormalizedRef.current = coords;

      if (isDoubleTap) {
        if (pendingClickTimerRef.current !== null) {
          window.clearTimeout(pendingClickTimerRef.current);
          pendingClickTimerRef.current = null;
        }
        lastTapRef.current = null;
        safeSendControl({ type: 'mouse_double_click', x: coords.x, y: coords.y });
      } else {
        lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
        pendingClickTimerRef.current = window.setTimeout(() => {
          pendingClickTimerRef.current = null;
          safeSendControl({
            type: 'mouse_click',
            button: 'left',
            x: coords.x,
            y: coords.y,
          });
        }, DOUBLE_TAP_WINDOW_MS);
      }
      return;
    }

    if (isDoubleTap) {
      if (pendingClickTimerRef.current !== null) {
        window.clearTimeout(pendingClickTimerRef.current);
        pendingClickTimerRef.current = null;
      }
      lastTapRef.current = null;
      safeSendControl({ type: 'mouse_double_click' });
    } else {
      lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
      pendingClickTimerRef.current = window.setTimeout(() => {
        pendingClickTimerRef.current = null;
        safeSendControl({ type: 'mouse_click', button: 'left' });
      }, DOUBLE_TAP_WINDOW_MS);
    }
  };

  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const deltaY = e.deltaY < 0 ? 120 : -120;
    safeSendControl({ type: 'mouse_scroll', deltaY });
  };

  const handleRightClickAction = () => {
    if (inputMode === 'mouse') {
      const { x, y } = lastNormalizedRef.current;
      safeSendControl({ type: 'mouse_click', button: 'right', x, y });
    } else {
      safeSendControl({ type: 'mouse_click', button: 'right' });
    }
    setLastCommandLabel(t.viewer.rightClick);
  };

  const handleScrollAction = (direction: 'up' | 'down') => {
    const deltaY = direction === 'up' ? 240 : -240;
    safeSendControl({ type: 'mouse_scroll', deltaY });
    setLastCommandLabel(direction === 'up' ? t.viewer.scrollUp : t.viewer.scrollDown);
  };

  const handleVirtualKeyPress = (displayLabel: string, wireKey: string) => {
    safeSendControl({ type: 'key_press', key: wireKey });
    setLastCommandLabel(displayLabel);
    if (isKeyboardOpenRef.current) {
      nativeInputRef.current?.focus({ preventScroll: true });
    }
  };

  const syncLiveTextDiff = useCallback(
    (nextValue: string) => {
      const prevValue = prevValueRef.current;
      if (nextValue === prevValue) return;

      let prefixLen = 0;
      const minLen = Math.min(prevValue.length, nextValue.length);
      while (
        prefixLen < minLen &&
        prevValue.charCodeAt(prefixLen) === nextValue.charCodeAt(prefixLen)
      ) {
        prefixLen += 1;
      }

      if (prefixLen > 0) {
        const prevCode = prevValue.charCodeAt(prefixLen - 1);
        if (prevCode >= 0xd800 && prevCode <= 0xdbff) {
          prefixLen -= 1;
        }
      }

      const deletedCount = Array.from(prevValue.slice(prefixLen)).length;
      for (let i = 0; i < deletedCount; i += 1) {
        safeSendControl({ type: 'key_press', key: 'backspace' });
      }

      const addedText = nextValue.slice(prefixLen);
      if (addedText.length > 0) {
        safeSendControl({ type: 'text_input', text: addedText });
        setLastCommandLabel(addedText);
      } else if (deletedCount > 0) {
        setLastCommandLabel(t.viewer.virtualKeys.backspace);
      }

      prevValueRef.current = nextValue;
    },
    [safeSendControl, t.viewer.virtualKeys.backspace],
  );

  const handleNativeInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = e.target.value;
    setNativeText(nextValue);

    if (!isComposingRef.current) {
      syncLiveTextDiff(nextValue);
    }
  };

  const handleNativeCompositionStart = () => {
    isComposingRef.current = true;
  };

  const handleNativeCompositionEnd = (e: React.CompositionEvent<HTMLInputElement>) => {
    isComposingRef.current = false;
    const nextValue = e.currentTarget.value;
    setNativeText(nextValue);
    syncLiveTextDiff(nextValue);
  };

  const handleNativeInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && e.currentTarget.value.length === 0) {
      e.preventDefault();
      safeSendControl({ type: 'key_press', key: 'backspace' });
      setLastCommandLabel(t.viewer.virtualKeys.backspace);
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (isComposingRef.current) {
        isComposingRef.current = false;
      }
      if (e.currentTarget.value !== prevValueRef.current) {
        syncLiveTextDiff(e.currentTarget.value);
      }
      safeSendControl({ type: 'key_press', key: 'enter' });
      setLastCommandLabel(t.viewer.virtualKeys.enter);
      setNativeText('');
      prevValueRef.current = '';
    }
  };

  const handleNativeFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (nativeText !== prevValueRef.current) {
      syncLiveTextDiff(nativeText);
    }
    safeSendControl({ type: 'key_press', key: 'enter' });
    setLastCommandLabel(t.viewer.virtualKeys.enter);
    setNativeText('');
    prevValueRef.current = '';
  };

  const sectionStyle: React.CSSProperties | undefined =
    isKeyboardOpen && viewportBox
      ? isFullscreen
        ? {
            top: `${viewportBox.offsetTop}px`,
            height: `${viewportBox.height}px`,
            bottom: 'auto',
          }
        : {
            height: `${viewportBox.height}px`,
          }
      : undefined;

  return (
    <section
      ref={containerRef}
      aria-label={t.viewer.stageTitle}
      style={sectionStyle}
      className={`flex flex-col bg-[#0F172A] border border-[#1E3A8A]/70 overflow-hidden shadow-lg ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none' : 'relative rounded-2xl'
      }`}
    >
      {!isToolbarCollapsed && !isKeyboardOpen && (
        <div className="bg-[#0F172A] border-b border-slate-800 px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#1E3A8A] flex items-center justify-center shrink-0">
              <Monitor className="w-4 h-4 text-sky-300" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-400 truncate">
                {t.viewer.connectedToLabel}
              </p>
              <p
                dir="ltr"
                className="text-sm font-mono-tabular font-semibold text-white truncate"
              >
                {formatSessionId(partnerId)}
              </p>
            </div>

            {!dataChannelOpen && (
              <div
                role="status"
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-950/80 border border-amber-500/40 px-2.5 py-1 text-xs font-medium text-amber-200 whitespace-nowrap shrink-0"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                <span>{t.viewer.controlChannelDisconnected}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {zoom > 1 && (
              <button
                type="button"
                onClick={handleResetZoom}
                className="min-h-[44px] px-3 rounded-xl bg-[#1E3A8A]/80 hover:bg-[#1E3A8A] border border-[#3B82F6]/50 text-sky-100 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.viewer.resetZoom}</span>
              </button>
            )}

            <div
              role="group"
              aria-label={
                inputMode === 'mouse'
                  ? t.viewer.inputModeMouse
                  : t.viewer.inputModeTouchpad
              }
              className="inline-flex items-center bg-slate-900 border border-slate-700 rounded-xl p-1"
            >
              <button
                type="button"
                onClick={() => onToggleInputMode('mouse')}
                className={`min-h-[36px] px-2.5 sm:px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  inputMode === 'mouse'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <MousePointer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{t.viewer.inputModeMouse}</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleInputMode('touchpad')}
                className={`min-h-[36px] px-2.5 sm:px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  inputMode === 'touchpad'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Touchpad className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">{t.viewer.inputModeTouchpad}</span>
              </button>
            </div>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleKeyboardToggleClick}
              aria-pressed={isKeyboardOpen}
              className={`min-h-[44px] px-3 rounded-xl border text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isKeyboardOpen
                  ? 'bg-[#2563EB] border-[#3B82F6] text-white'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
              }`}
            >
              <Keyboard className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">{t.viewer.keyboardToggle}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              aria-label={isFullscreen ? t.viewer.fullscreenExit : t.viewer.fullscreenEnter}
              title={isFullscreen ? t.viewer.fullscreenExit : t.viewer.fullscreenEnter}
              className="min-h-[44px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">{t.viewer.fullscreenExit}</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">{t.viewer.fullscreenEnter}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (isKeyboardOpenRef.current) {
                  closeKeyboard();
                }
                setIsToolbarCollapsed(true);
              }}
              aria-label={t.viewer.collapseToolbar}
              title={t.viewer.collapseToolbar}
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onDisconnect}
              className="min-h-[44px] px-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PhoneOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.viewer.disconnect}</span>
            </button>
          </div>
        </div>
      )}

      <div
        ref={stageRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={(e) => handleStagePointerEnd(e, false)}
        onPointerCancel={(e) => handleStagePointerEnd(e, true)}
        onContextMenu={(e) => e.preventDefault()}
        onWheel={handleStageWheel}
        className={`relative flex-1 min-h-0 bg-black select-none touch-none overflow-hidden flex items-center justify-center ${
          !isFullscreen && !isKeyboardOpen
            ? 'aspect-video min-h-[280px] sm:min-h-[440px]'
            : ''
        } ${inputMode === 'touchpad' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'}`}
      >
        <div
          className="w-full h-full flex items-center justify-center pointer-events-none"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
          }}
        >
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-contain bg-black pointer-events-none"
          />
        </div>

        {!remoteStream && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0F172A] px-6 text-center pointer-events-none">
            <Loader2 className="w-8 h-8 text-[#3B82F6] animate-spin" aria-hidden="true" />
            <p className="text-sm text-slate-300">{t.viewer.waitingForVideo}</p>
          </div>
        )}

        {isToolbarCollapsed ? (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            className="absolute top-3 end-3 z-40"
          >
            <button
              type="button"
              onClick={() => setIsToolbarCollapsed(false)}
              aria-label={t.viewer.expandToolbar}
              title={t.viewer.expandToolbar}
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[#0F172A]/65 hover:bg-[#0F172A]/90 border border-white/20 text-white backdrop-blur-sm inline-flex items-center justify-center shadow-md transition-colors cursor-pointer"
            >
              <ChevronDown className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <>
            <div className="absolute bottom-3 start-3 z-20 pointer-events-none flex items-center gap-2 rounded-lg bg-[#0F172A]/80 border border-slate-700/80 px-2.5 py-1 text-[11px] text-slate-200 backdrop-blur-sm">
              <span>{inputMode === 'mouse' ? t.viewer.mouseHint : t.viewer.touchpadHint}</span>
              {zoom > 1 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-sky-300">
                    {zoom.toFixed(1)}x
                  </span>
                </>
              )}
              {lastCommandLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-sky-300 max-w-[120px] truncate">
                    {t.viewer.lastKeyPressed}: {lastCommandLabel}
                  </span>
                </>
              )}
            </div>

            <div
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              className="absolute bottom-3 end-3 z-30 flex items-center gap-1.5 rounded-xl bg-[#0F172A]/90 border border-slate-700/90 p-1 backdrop-blur-sm shadow-lg"
            >
              <button
                type="button"
                onClick={handleRightClickAction}
                aria-label={t.viewer.rightClick}
                title={t.viewer.rightClick}
                className="min-h-[38px] px-2.5 rounded-lg bg-slate-800/90 hover:bg-[#1E3A8A] active:bg-[#2563EB] text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MousePointerClick className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
                <span>{t.viewer.rightClick}</span>
              </button>

              <button
                type="button"
                onClick={() => handleScrollAction('up')}
                aria-label={t.viewer.scrollUp}
                title={t.viewer.scrollUp}
                className="min-h-[38px] min-w-[38px] rounded-lg bg-slate-800/90 hover:bg-[#1E3A8A] active:bg-[#2563EB] text-slate-100 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => handleScrollAction('down')}
                aria-label={t.viewer.scrollDown}
                title={t.viewer.scrollDown}
                className="min-h-[38px] min-w-[38px] rounded-lg bg-slate-800/90 hover:bg-[#1E3A8A] active:bg-[#2563EB] text-slate-100 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </>
        )}

        <div
          aria-hidden="true"
          className="absolute z-20 pointer-events-none transition-transform duration-75 ease-out"
          style={{
            left: `${pointerPos.x}%`,
            top: `${pointerPos.y}%`,
            transform: 'translate(-20%, -20%)',
          }}
        >
          {inputMode === 'touchpad' && (
            <div className="w-6 h-6 rounded-full border-2 border-[#3B82F6] bg-[#3B82F6]/20" />
          )}
        </div>
      </div>

      <div
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onPointerMove={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onClick={() => {
          if (isKeyboardOpenRef.current) {
            nativeInputRef.current?.focus({ preventScroll: true });
          }
        }}
        className={
          !isToolbarCollapsed && isKeyboardOpen
            ? 'shrink-0 w-full bg-slate-950 border-t border-slate-700 px-3 sm:px-4 py-2.5 z-20'
            : 'opacity-0 w-px h-px overflow-hidden absolute bottom-0 start-0 -z-10'
        }
      >
        <div className="max-w-2xl mx-auto space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div dir="ltr" className="flex items-center gap-1.5 flex-wrap">
              {[
                { label: t.viewer.virtualKeys.esc, wire: 'escape' },
                { label: t.viewer.virtualKeys.tab, wire: 'tab' },
                { label: t.viewer.virtualKeys.ctrl, wire: 'ctrl' },
                { label: t.viewer.virtualKeys.alt, wire: 'alt' },
              ].map((item) => (
                <button
                  key={item.wire}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleVirtualKeyPress(item.label, item.wire);
                  }}
                  className="min-h-[34px] px-2.5 rounded-lg bg-slate-800 hover:bg-[#1E3A8A] active:bg-[#2563EB] border border-slate-700 text-xs font-mono-tabular font-medium text-slate-200 transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.stopPropagation();
                closeKeyboard();
              }}
              aria-label={t.viewer.keyboardClose}
              className="min-h-[34px] px-2.5 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-800 inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.viewer.keyboardClose}</span>
            </button>
          </div>

          <form onSubmit={handleNativeFormSubmit}>
            <input
              ref={nativeInputRef}
              type="text"
              value={nativeText}
              onChange={handleNativeInputChange}
              onCompositionStart={handleNativeCompositionStart}
              onCompositionEnd={handleNativeCompositionEnd}
              onKeyDown={handleNativeInputKeyDown}
              autoComplete="off"
              autoCapitalize="none"
              enterKeyHint="enter"
              placeholder={t.viewer.nativeTextPlaceholder}
              className="w-full min-h-[40px] px-3 rounded-lg bg-slate-900 border border-slate-700 text-base sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/25"
            />
          </form>
        </div>
      </div>
    </section>
  );
}
