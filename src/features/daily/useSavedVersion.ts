import { useEffect, useState } from 'react';

/**
 * A number that changes whenever saved results may have changed under this page:
 * it came back from the back/forward cache, its tab was shown again, or another
 * tab wrote to storage. Use it as a dependency of anything read from the repository.
 */
export function useSavedVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) bump();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') bump();
    };
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('storage', bump);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('storage', bump);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  return version;
}
