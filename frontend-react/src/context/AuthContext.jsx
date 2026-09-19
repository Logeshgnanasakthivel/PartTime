import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createApiFetch, warmUpBackend } from "../api/apiFetch";
import { computeProfileComplete } from "../utils/profile";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [authToken, setAuthToken] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [restoring, setRestoring] = useState(true);

  // apiFetch needs the *latest* token inside a stable closure (it must not be recreated on every
  // token change, or every consumer re-renders) - a ref mirrors the state for that read.
  // Assigned directly during render (not in a useEffect): React fires a mounting child's effects
  // before its parent's, so a data-fetching view that mounts in the same commit as login() (e.g.
  // MainLayout appearing the instant `verified` flips true) could call apiFetch before an effect
  // here had run, reading a stale/null token and failing with "Not authenticated". Writing the ref
  // during render is safe (it doesn't affect this render's output) and guarantees it's correct
  // before any effect - in this component or a descendant - can possibly run.
  const tokenRef = useRef(null);
  tokenRef.current = authToken;

  const logout = useCallback(() => {
    localStorage.removeItem("authToken");
    localStorage.removeItem("currentUser");
    sessionStorage.removeItem("otpPendingPhone");
    sessionStorage.removeItem("otpResendDeadline");
    setAuthToken(null);
    setCurrentUser(null);
  }, []);

  const apiFetch = useMemo(() => createApiFetch(() => tokenRef.current, logout), [logout]);

  const login = useCallback((token, user) => {
    localStorage.setItem("authToken", token);
    localStorage.setItem("currentUser", JSON.stringify(user));
    setAuthToken(token);
    setCurrentUser(user);
  }, []);

  const updateCurrentUser = useCallback((user) => {
    localStorage.setItem("currentUser", JSON.stringify(user));
    setCurrentUser(user);
  }, []);

  // Auto-restore login session on first load. The token is only trusted after the backend
  // confirms it's still valid - a stale/expired token in localStorage must not grant access.
  useEffect(() => {
    warmUpBackend();
    const savedToken = localStorage.getItem("authToken");
    if (!savedToken) {
      setRestoring(false);
      return;
    }
    tokenRef.current = savedToken;
    (async () => {
      try {
        const user = await apiFetch("/api/profile/me");
        localStorage.setItem("currentUser", JSON.stringify(user));
        setAuthToken(savedToken);
        setCurrentUser(user);
      } catch {
        logout();
      } finally {
        setRestoring(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isProfileComplete = useCallback(() => computeProfileComplete(currentUser), [currentUser]);

  const value = useMemo(
    () => ({
      authToken,
      currentUser,
      restoring,
      login,
      logout,
      updateCurrentUser,
      isProfileComplete,
      apiFetch,
    }),
    [authToken, currentUser, restoring, login, logout, updateCurrentUser, isProfileComplete, apiFetch]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
