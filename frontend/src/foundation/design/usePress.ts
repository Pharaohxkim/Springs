import { useCallback } from 'react';
import { hapticImpact } from './haptics';

/**
 * Attach to any pressable element. Applies the global `.press` class
 * (scale 0.98 + shadow collapse on :active) plus haptic feedback on native.
 */
export function usePress() {
  const onPointerDown = useCallback(() => {
    void hapticImpact('light');
  }, []);

  return { onPointerDown, className: 'press' };
}