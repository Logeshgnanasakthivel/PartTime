import { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { GoogleSignIn } from "@capawesome/capacitor-google-sign-in";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { GOOGLE_CLIENT_ID } from "../../api/config";
import OtpPanel from "./OtpPanel";

const IS_NATIVE = Capacitor.isNativePlatform();

function whenGoogleReady(timeoutMs = 10000) {
  return new Promise((resolve) => {
    if (window.google?.accounts?.id) {
      resolve(true);
      return;
    }
    const state = window.__gsiState__;
    if (state?.failed) {
      resolve(false);
      return;
    }
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearInterval(poll);
      clearTimeout(giveUp);
      resolve(ok && !!window.google?.accounts?.id);
    };
    // Primary signal: the onload/onerror hooks installed in index.html.
    if (state) state.waiters.push(finish);
    // Fallbacks, in case the SDK was already loading before those hooks ran, or an
    // extension/ad-blocker swallows the load event.
    const poll = setInterval(() => {
      if (window.google?.accounts?.id) finish(true);
    }, 100);
    const giveUp = setTimeout(() => finish(false), timeoutMs);
  });
}

function GoogleLoginPanel({ authMode, setAuthMode }) {
  const { login, apiFetch } = useAuth();
  const showToast = useToast();
  const containerRef = useRef(null);
  const renderedRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("loading"); // loading | unavailable | ready

  const submitIdToken = useCallback(
    async (idToken) => {
      setBusy(true);
      try {
        const { token, user } = await apiFetch("/api/auth/google", {
          method: "POST",
          body: JSON.stringify({ credential: idToken }),
        });
        showToast("Google Sign-In Successful", `Welcome, ${user.name}!`);
        login(token, user);
      } catch (err) {
        showToast("Google Sign-In Failed", err.message);
      } finally {
        setBusy(false);
      }
    },
    [apiFetch, login, showToast]
  );

  const handleCredential = useCallback((response) => submitIdToken(response.credential), [submitIdToken]);

  // Google's web sign-in SDK (below) only works loaded in a real browser tab - inside the
  // packaged Android/iOS app's WebView it fails with "Error 400: origin_mismatch", since the
  // WebView's origin was never authorized in Google Cloud Console. The native plugin instead
  // goes through the OS's own account picker, so this whole branch skips the web SDK entirely.
  useEffect(() => {
    if (!IS_NATIVE) return;
    let cancelled = false;
    (async () => {
      const configured =
        GOOGLE_CLIENT_ID && GOOGLE_CLIENT_ID !== "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com";
      if (!configured) {
        if (!cancelled) setStatus("unavailable");
        return;
      }
      try {
        // initialize(...) always takes the WEB client ID, on every platform including native -
        // the Android/iOS OAuth clients registered in Google Cloud Console (by package name +
        // signing fingerprint) authorize the app itself, but the ID token this returns is still
        // audienced for the web client ID, which is what the backend already verifies against.
        await GoogleSignIn.initialize({ clientId: GOOGLE_CLIENT_ID });
        if (!cancelled) setStatus("ready");
      } catch {
        if (!cancelled) setStatus("unavailable");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const nativeSignIn = useCallback(async () => {
    setBusy(true);
    try {
      const result = await GoogleSignIn.signIn();
      await submitIdToken(result.idToken);
    } catch (err) {
      if (err?.message && !/cancel/i.test(err.message)) {
        showToast("Google Sign-In Failed", err.message);
      }
    } finally {
      setBusy(false);
    }
  }, [submitIdToken, showToast]);

  useEffect(() => {
    if (IS_NATIVE) return;
    let cancelled = false;

    (async () => {
      const configured =
        GOOGLE_CLIENT_ID && GOOGLE_CLIENT_ID !== "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com";
      if (!configured) {
        if (!cancelled) setStatus("unavailable");
        return;
      }

      const ready = await whenGoogleReady();
      if (cancelled) return;
      if (!ready) {
        setStatus("unavailable");
        return;
      }

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleCredential,
        auto_select: false,
        cancel_on_tap_outside: true,
      });

      // The container's only current child is our own placeholder <button> (rendered by React
      // below, still showing because `status` hasn't flipped yet) - guarding on hasChildNodes()
      // here would always see that placeholder and skip rendering the real button entirely,
      // which is exactly why it went missing. Instead, append a dedicated fresh div for Google's
      // button (mirroring the original vanilla code's `realBtn` element) and render into that;
      // React unmounts the placeholder separately once `status` becomes "ready" below.
      // `renderedRef` (not a DOM check) guards against React StrictMode's dev-only double-invoke
      // of this effect creating two button divs.
      if (containerRef.current && !renderedRef.current) {
        renderedRef.current = true;
        const realBtn = document.createElement("div");
        containerRef.current.appendChild(realBtn);
        window.google.accounts.id.renderButton(realBtn, {
          type: "standard",
          theme: "filled_black",
          size: "large",
          text: "signin_with",
          shape: "pill",
          logo_alignment: "left",
          width: Math.min(360, Math.max(200, Math.floor(containerRef.current.clientWidth || 320))),
        });
      }
      setStatus("ready");

      // One Tap is an optional convenience on top of the button, never the only way in.
      try {
        window.google.accounts.id.prompt();
      } catch {
        /* One Tap is best effort */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [handleCredential]);

  return (
    <div id="google-login-panel" className="auth-panel active">
      <div
        id="google-signin-btn-container"
        className={`google-btn-container${busy ? " is-busy" : ""}`}
        aria-busy={busy ? "true" : "false"}
        ref={containerRef}
      >
        {(IS_NATIVE || status !== "ready") && (
          <button
            id="google-signin-btn"
            className="btn google-btn"
            disabled={status === "loading" || busy}
            onClick={() => {
              if (status === "unavailable") {
                showToast(
                  "Google Sign-In unavailable",
                  "Google's sign-in service could not be loaded. Please sign in with your email and password, or disable any script blocker and reload."
                );
              } else if (IS_NATIVE && status === "ready") {
                nativeSignIn();
              }
            }}
          >
            <svg className="google-logo" viewBox="0 0 24 24">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                fill="#EA4335"
              />
            </svg>
            <span id="google-signin-btn-label">
              {status === "unavailable"
                ? "Google Sign-In unavailable"
                : status === "ready"
                  ? "Sign in with Google"
                  : "Loading Google Sign-In…"}
            </span>
          </button>
        )}
      </div>

      <div className="auth-divider">or</div>

      {authMode === "login" ? (
        <ManualLoginForm onSwitch={() => setAuthMode("signup")} />
      ) : (
        <ManualSignupForm onSwitch={() => setAuthMode("login")} />
      )}
    </div>
  );
}

function ManualLoginForm({ onSwitch }) {
  const { login, apiFetch } = useAuth();
  const showToast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const e = email.trim();
    const p = password.trim();
    if (!e || !p) {
      showToast("Invalid Input", "Please fill in all fields.");
      return;
    }
    setLoading(true);
    try {
      const { token, user } = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: e, password: p }),
      });
      showToast("Login Successful", `Welcome, ${user.name}!`);
      login(token, user);
    } catch (err) {
      showToast("Login Failed", err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="manual-login-form">
      <div className="form-group">
        <label htmlFor="login-email">Email Address</label>
        <input
          type="email"
          id="login-email"
          placeholder="name@domain.com"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck="false"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
        />
      </div>
      <div className="form-group">
        <label htmlFor="login-password">Password</label>
        <div className="password-container">
          <input
            type={showPw ? "text" : "password"}
            id="login-password"
            placeholder="••••••••"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
          />
          <span
            className="password-toggle-btn"
            role="button"
            tabIndex={0}
            aria-label={showPw ? "Hide password" : "Show password"}
            onClick={() => setShowPw((v) => !v)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setShowPw((v) => !v);
              }
            }}
          >
            {showPw ? "🙈" : "👁️"}
          </span>
        </div>
      </div>
      <button
        id="manual-login-btn"
        className={`btn btn-primary mt-10${loading ? " is-loading" : ""}`}
        disabled={loading}
        onClick={submit}
      >
        {loading ? (
          <>
            <span className="btn-spinner" aria-hidden="true"></span>Signing in…
          </>
        ) : (
          "Sign In"
        )}
      </button>
      <p className="auth-toggle-link">
        Don't have an account?{" "}
        <a
          href="#"
          id="show-signup-btn"
          onClick={(e) => {
            e.preventDefault();
            onSwitch();
          }}
        >
          Create one
        </a>
      </p>
    </div>
  );
}

function ManualSignupForm({ onSwitch }) {
  const { login, apiFetch } = useAuth();
  const showToast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const n = name.trim();
    const e = email.trim();
    const p = password.trim();
    if (!n || !e || !p) {
      showToast("Invalid Input", "Please fill in all fields.");
      return;
    }
    setLoading(true);
    try {
      const { token, user } = await apiFetch("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name: n, email: e, password: p }),
      });
      showToast("Account Created", `Welcome, ${user.name}! Please verify your phone number.`);
      login(token, user);
    } catch (err) {
      showToast("Registration Failed", err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="manual-signup-form">
      <div className="form-group">
        <label htmlFor="signup-name">Full Name</label>
        <input
          type="text"
          id="signup-name"
          placeholder="John Doe"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
        />
      </div>
      <div className="form-group">
        <label htmlFor="signup-email">Email Address</label>
        <input
          type="email"
          id="signup-email"
          placeholder="name@domain.com"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck="false"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
        />
      </div>
      <div className="form-group">
        <label htmlFor="signup-password">Password</label>
        <div className="password-container">
          <input
            type={showPw ? "text" : "password"}
            id="signup-password"
            placeholder="••••••••"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
          />
          <span
            className="password-toggle-btn"
            role="button"
            tabIndex={0}
            aria-label={showPw ? "Hide password" : "Show password"}
            onClick={() => setShowPw((v) => !v)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setShowPw((v) => !v);
              }
            }}
          >
            {showPw ? "🙈" : "👁️"}
          </span>
        </div>
      </div>
      <button
        id="manual-signup-btn"
        className={`btn btn-primary mt-10${loading ? " is-loading" : ""}`}
        disabled={loading}
        onClick={submit}
      >
        {loading ? (
          <>
            <span className="btn-spinner" aria-hidden="true"></span>Creating account…
          </>
        ) : (
          "Create Account"
        )}
      </button>
      <p className="auth-toggle-link">
        Already have an account?{" "}
        <a
          href="#"
          id="show-login-btn"
          onClick={(e) => {
            e.preventDefault();
            onSwitch();
          }}
        >
          Sign In
        </a>
      </p>
    </div>
  );
}

export default function AuthView() {
  const { currentUser } = useAuth();
  const [panel, setPanel] = useState(currentUser && !currentUser.phone_verified ? "otp" : "auth");
  const [authMode, setAuthMode] = useState("login");

  useEffect(() => {
    setPanel(currentUser && !currentUser.phone_verified ? "otp" : "auth");
  }, [currentUser]);

  return (
    <div id="auth-view" className="view active">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="logo-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
              <path d="M12 11v6"></path>
              <path d="M9 14h6"></path>
            </svg>
          </div>
          <h1>FlexiWork</h1>
          <p>Your gateway to instant nearby part-time jobs</p>
        </div>

        {panel === "otp" ? (
          <OtpPanel />
        ) : (
          <GoogleLoginPanel authMode={authMode} setAuthMode={setAuthMode} />
        )}
      </div>
    </div>
  );
}
