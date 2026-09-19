// The real value is set via VITE_API_BASE in .env (gitignored - see .env.example).
export const API_BASE = (import.meta.env.VITE_API_BASE || "").replace(/\/$/, "");

// Google OAuth Client ID (public identifier, not a secret).
export const GOOGLE_CLIENT_ID = "629331608437-obqki643lgm3188nf98e62a3khpqhfap.apps.googleusercontent.com";
