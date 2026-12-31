import { useEffect, useState } from 'react';

// Detects primary touch/narrow mobile viewports cleanly without breaking desktop resizing
export function isTouchMobileNow() {
  if (typeof window === 'undefined') return false;
  const narrow = window.innerWidth < 768;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  return Boolean(narrow || (coarse && window.innerWidth < 1024));
}

export function useIsTouchMobile() {
  const [mobile, setMobile] = useState(isTouchMobileNow);
  useEffect(() => {
    const update = () => setMobile(isTouchMobileNow());
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return mobile;
}
