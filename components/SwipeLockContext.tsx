import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

interface SwipeLockContextValue {
  acquire: (reason: string) => void;
  release: (reason: string) => void;
  locked: boolean;
}

const SwipeLockContext = createContext<SwipeLockContextValue | null>(null);

export function SwipeLockProvider({ children }: { children: ReactNode }) {
  const reasonsRef = useRef<Set<string>>(new Set());
  const [locked, setLocked] = useState(false);

  const acquire = useCallback((reason: string) => {
    reasonsRef.current.add(reason);
    setLocked(reasonsRef.current.size > 0);
  }, []);

  const release = useCallback((reason: string) => {
    reasonsRef.current.delete(reason);
    setLocked(reasonsRef.current.size > 0);
  }, []);

  const value = useMemo(
    () => ({
      acquire,
      release,
      locked,
    }),
    [acquire, release, locked],
  );

  return (
    <SwipeLockContext.Provider value={value}>
      {children}
    </SwipeLockContext.Provider>
  );
}

export function useSwipeLock(): SwipeLockContextValue {
  const ctx = useContext(SwipeLockContext);
  if (!ctx) {
    throw new Error("useSwipeLock must be used inside SwipeLockProvider");
  }
  return ctx;
}
