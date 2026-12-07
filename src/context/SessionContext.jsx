import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  bootstrapSession,
  endSession,
  getAuthMeta,
  subscribeSession,
} from '../services/sessionService.js';

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [meta, setMeta] = useState(() => getAuthMeta());

  useEffect(() => {
    let alive = true;
    const unsubscribe = subscribeSession((next) => {
      if (!alive) return;
      setSession(next);
      setMeta(getAuthMeta());
    });

    bootstrapSession()
      .then((next) => {
        if (alive) setSession(next);
      })
      .catch((nextError) => {
        if (alive) setError(nextError);
      })
      .finally(() => {
        if (alive) {
          setMeta(getAuthMeta());
          setLoading(false);
        }
      });

    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await bootstrapSession({ force: true });
      setSession(next);
      setMeta(getAuthMeta());
      return next;
    } catch (nextError) {
      setError(nextError);
      setMeta(getAuthMeta());
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await endSession();
    setSession(null);
    setMeta(getAuthMeta());
  }, []);

  const value = useMemo(
    () => ({
      session,
      loading,
      error,
      meta,
      refresh,
      logout,
      setSession,
    }),
    [session, loading, error, meta, refresh, logout],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}
