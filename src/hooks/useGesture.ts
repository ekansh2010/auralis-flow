import { useRef, useCallback } from 'react';

type GestureDirection = 'left' | 'right' | 'up' | 'down' | null;

interface GestureCallbacks {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
  threshold?: number;
}

export const useGesture = (callbacks: GestureCallbacks) => {
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const threshold = callbacks.threshold || 50;

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  }, []);

  const onTouchEnd = useCallback((e: React.TouchEvent) => {
    if (!touchStart.current) return;

    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - touchStart.current.x;
    const deltaY = touch.clientY - touchStart.current.y;

    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    let direction: GestureDirection = null;

    if (absX > absY && absX > threshold) {
      direction = deltaX > 0 ? 'right' : 'left';
    } else if (absY > absX && absY > threshold) {
      direction = deltaY > 0 ? 'down' : 'up';
    }

    if (direction === 'left') callbacks.onSwipeLeft?.();
    if (direction === 'right') callbacks.onSwipeRight?.();
    if (direction === 'up') callbacks.onSwipeUp?.();
    if (direction === 'down') callbacks.onSwipeDown?.();

    touchStart.current = null;
  }, [callbacks, threshold]);

  // Mouse drag support for desktop
  const mouseStart = useRef<{ x: number; y: number } | null>(null);

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    mouseStart.current = { x: e.clientX, y: e.clientY };
  }, []);

  const onMouseUp = useCallback((e: React.MouseEvent) => {
    if (!mouseStart.current) return;

    const deltaX = e.clientX - mouseStart.current.x;
    const deltaY = e.clientY - mouseStart.current.y;

    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    let direction: GestureDirection = null;

    if (absX > absY && absX > threshold) {
      direction = deltaX > 0 ? 'right' : 'left';
    } else if (absY > absX && absY > threshold) {
      direction = deltaY > 0 ? 'down' : 'up';
    }

    if (direction === 'left') callbacks.onSwipeLeft?.();
    if (direction === 'right') callbacks.onSwipeRight?.();
    if (direction === 'up') callbacks.onSwipeUp?.();
    if (direction === 'down') callbacks.onSwipeDown?.();

    mouseStart.current = null;
  }, [callbacks, threshold]);

  return {
    onTouchStart,
    onTouchEnd,
    onMouseDown,
    onMouseUp,
  };
};
