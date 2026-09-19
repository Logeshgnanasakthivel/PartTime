import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ToastProvider } from "./context/ToastContext.jsx";
import { RoleProvider } from "./context/RoleContext.jsx";
import { UIProvider } from "./context/UIContext.jsx";
import { API_BASE } from "./api/config.js";
import { initNativeShell } from "./native/capacitorSetup.js";
import "./styles/app.css";

initNativeShell();

// Preconnect to the real API origin as soon as it's known, so the first API call isn't also
// paying for the TLS handshake. Kept out of a static <link> tag so the API URL itself never has
// to be hardcoded in tracked source (it comes from VITE_API_BASE, a gitignored .env value).
if (API_BASE) {
  const apiPreconnect = document.createElement("link");
  apiPreconnect.rel = "preconnect";
  apiPreconnect.href = API_BASE;
  apiPreconnect.crossOrigin = "anonymous";
  document.head.appendChild(apiPreconnect);
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AuthProvider>
      <ToastProvider>
        <RoleProvider>
          <UIProvider>
            <App />
          </UIProvider>
        </RoleProvider>
      </ToastProvider>
    </AuthProvider>
  </StrictMode>
);
