import { createContext, useCallback, useContext, useEffect, useState } from "react";

const RoleContext = createContext(null);
const ROLE_STORAGE_KEY = "currentRole";

// Drives the whole app's seek (employee, cyan/emerald) vs hire (employer, indigo/purple) color
// theme by mutating the --theme-* CSS custom properties on the root element. Every themed rule in
// styles/app.css reads only --theme-primary/--theme-primary-glow/--theme-gradient, so flipping
// these three here re-skins buttons, badges, borders, etc. everywhere with no other code involved.
export function RoleProvider({ children }) {
  // Persisted across reloads: an employer mid-task who refreshes the page should land back in
  // employer mode, not get silently bounced to the employee view.
  const [currentRole, setCurrentRoleRaw] = useState(
    () => localStorage.getItem(ROLE_STORAGE_KEY) || "employee"
  );

  const setCurrentRole = useCallback((role) => {
    localStorage.setItem(ROLE_STORAGE_KEY, role);
    setCurrentRoleRaw(role);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (currentRole === "employee") {
      root.style.setProperty("--theme-primary", "var(--color-seek)");
      root.style.setProperty("--theme-primary-glow", "var(--color-seek-glow)");
      root.style.setProperty("--theme-gradient", "var(--color-seek-gradient)");
    } else {
      root.style.setProperty("--theme-primary", "var(--color-hire)");
      root.style.setProperty("--theme-primary-glow", "var(--color-hire-glow)");
      root.style.setProperty("--theme-gradient", "var(--color-hire-gradient)");
    }
  }, [currentRole]);

  return <RoleContext.Provider value={{ currentRole, setCurrentRole }}>{children}</RoleContext.Provider>;
}

export function useRole() {
  return useContext(RoleContext);
}
