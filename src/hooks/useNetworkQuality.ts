import { useEffect, useState } from 'react';

interface NetworkInfoLike {
  effectiveType?: string;
  saveData?: boolean;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

export interface NetworkQualityState {
  online: boolean;
  isSlowConnection: boolean;
  effectiveType: string;
  saveData: boolean;
}

function readNetworkState(): NetworkQualityState {
  if (typeof navigator === 'undefined') {
    return { online: true, isSlowConnection: false, effectiveType: '4g', saveData: false };
  }
  const conn = (navigator as Navigator & { connection?: NetworkInfoLike }).connection;
  const effectiveType = conn?.effectiveType ?? '4g';
  const saveData = Boolean(conn?.saveData);
  const isSlowConnection =
    saveData || effectiveType === 'slow-2g' || effectiveType === '2g' || effectiveType === '3g';
  return {
    online: navigator.onLine,
    isSlowConnection,
    effectiveType,
    saveData,
  };
}

export function useNetworkQuality(): NetworkQualityState {
  const [state, setState] = useState<NetworkQualityState>(readNetworkState);

  useEffect(() => {
    const sync = () => setState(readNetworkState());
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    const conn = (navigator as Navigator & { connection?: NetworkInfoLike }).connection;
    conn?.addEventListener?.('change', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
      conn?.removeEventListener?.('change', sync);
    };
  }, []);

  return state;
}
