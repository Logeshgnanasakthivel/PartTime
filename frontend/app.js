// API base URL helper
// The real value is set by config.js (gitignored - see config.example.js), loaded before this file.
const API_BASE = (window.__API_BASE__ || "").replace(/\/$/, "");

// Google OAuth Client ID (Set your own Google Client ID here)
const GOOGLE_CLIENT_ID = "629331608437-obqki643lgm3188nf98e62a3khpqhfap.apps.googleusercontent.com";

// Generic person-silhouette avatar shown whenever a user has no profile picture set.
// A self-contained SVG data URI, not an external image, so it never depends on a third-party host.
const DEFAULT_AVATAR = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='50' fill='%231e293b'/%3E%3Ccircle cx='50' cy='38' r='18' fill='%2364748b'/%3E%3Cpath d='M50 60c-22 0-36 12-36 27v3c0 5 4 9 9 9h54c5 0 9-4 9-9v-3c0-15-14-27-36-27z' fill='%2364748b'/%3E%3C/svg%3E";

// Global App State
let currentUser = null;
let authToken = null;
let currentRole = "employee"; // "employee" or "employer"
let activeCategory = "all";
let searchFilter = "";
let locationFilter = "";
let allJobs = [];
let jobsNextCursor = null;
let myApplications = [];
let applicationsNextCursor = null;
let activeChatPartnerId = null;
let activeChatJobId = null;
let chatPollingTimer = null;
let activeChats = [];
let selectedRatingStars = 5;
let currentChatAttachedImageBase64 = null;

// ================= DOM ELEMENTS =================
const elements = {
    authView: document.getElementById("auth-view"),
    mainView: document.getElementById("main-view"),
    googleSignInBtn: document.getElementById("google-signin-btn"),
    googleSignInBtnLabel: document.getElementById("google-signin-btn-label"),
    googleSignInBtnContainer: document.getElementById("google-signin-btn-container"),
    otpPanel: document.getElementById("otp-panel"),
    googleLoginPanel: document.getElementById("google-login-panel"),

    // OTP DOM
    phoneInputGroup: document.getElementById("phone-input-group"),
    phoneNumberInput: document.getElementById("phone-number"),
    sendOtpBtn: document.getElementById("send-otp-btn"),
    otpVerifyGroup: document.getElementById("otp-verify-group"),
    otpCodeInput: document.getElementById("otp-code"),
    verifyOtpBtn: document.getElementById("verify-otp-btn"),
    resendLink: document.getElementById("resend-link"),
    changePhoneBtn: document.getElementById("change-phone-btn"),
    
    // Sidebar
    sidebarUserAvatar: document.getElementById("sidebar-user-avatar"),
    sidebarUserName: document.getElementById("sidebar-user-name"),
    sidebarUserRating: document.getElementById("sidebar-user-rating"),
    roleToggleBtn: document.getElementById("role-toggle-btn"),
    roleBadge: document.getElementById("role-badge"),
    viewTitle: document.getElementById("view-title"),
    seekMenuGroup: document.getElementById("seek-menu-group"),
    hireMenuGroup: document.getElementById("hire-menu-group"),
    menuItems: document.querySelectorAll(".menu-item"),
    
    // Subviews
    subviews: {
        "employee-home": document.getElementById("employee-home"),
        "my-applications": document.getElementById("my-applications"),
        "employer-dashboard": document.getElementById("employer-dashboard"),
        "post-job-view": document.getElementById("post-job-view"),
        "chats-view": document.getElementById("chats-view"),
        "profile-view": document.getElementById("profile-view")
    },
    
    // Employee View
    jobSearchInput: document.getElementById("job-search-input"),
    jobLocationInput: document.getElementById("job-location-input"),
    searchJobsBtn: document.getElementById("search-jobs-btn"),
    categoryCards: document.querySelectorAll(".category-card"),
    categoriesContainer: document.querySelector(".categories-container"),
    jobsList: document.getElementById("jobs-list"),
    jobsCount: document.getElementById("jobs-count"),
    myApplicationsList: document.getElementById("my-applications-list"),
    loadMoreJobsBtn: document.getElementById("load-more-jobs-btn"),
    loadMoreApplicationsBtn: document.getElementById("load-more-applications-btn"),

    // Job Details Drawer
    jobDetailsDrawer: document.getElementById("job-details-drawer"),
    drawerOverlay: document.querySelector(".drawer-overlay"),
    closeDrawerBtn: document.querySelector(".close-drawer-btn"),
    drawerJobTitle: document.getElementById("drawer-job-title"),
    drawerPaymentVal: document.getElementById("drawer-payment-val"),
    drawerPaymentTypeVal: document.getElementById("drawer-payment-type-val"),
    drawerWorkTypeBadge: document.getElementById("drawer-work-type-badge"),
    drawerCategoryBadge: document.getElementById("drawer-category-badge"),
    drawerJobDesc: document.getElementById("drawer-job-desc"),
    drawerJobReqs: document.getElementById("drawer-job-reqs"),
    drawerEmployerImg: document.getElementById("drawer-employer-img"),
    drawerCompanyName: document.getElementById("drawer-company-name"),
    drawerEmployerName: document.getElementById("drawer-employer-name"),
    drawerEmployerRating: document.getElementById("drawer-employer-rating"),
    drawerEmployerRatingsCount: document.getElementById("drawer-employer-ratings-count"),
    drawerJobLocation: document.getElementById("drawer-job-location"),
    drawerCompanyLocation: document.getElementById("drawer-company-location"),
    drawerJobAddress: document.getElementById("drawer-job-address"),
    drawerJobContact: document.getElementById("drawer-job-contact"),
    drawerApplyBtn: document.getElementById("drawer-apply-btn"),
    drawerChatBtn: document.getElementById("drawer-chat-btn"),
    
    // Employer Dashboard
    statsTotalPosted: document.getElementById("stats-total-posted"),
    statsActivePosted: document.getElementById("stats-active-posted"),
    repostSelector: document.getElementById("repost-selector"),
    repostBtn: document.getElementById("repost-btn"),
    employerJobsList: document.getElementById("employer-jobs-list"),
    
    // Post Job Form
    postJobForm: document.getElementById("post-job-form"),
    editJobId: document.getElementById("edit-job-id"),
    jobTitleInput: document.getElementById("job-title"),
    jobCategorySelect: document.getElementById("job-category"),
    jobPaymentInput: document.getElementById("job-payment"),
    jobPaymentTypeSelect: document.getElementById("job-payment-type"),
    jobTypeWorkSelect: document.getElementById("job-type-work"),
    jobContactInput: document.getElementById("job-contact"),
    jobCompanyNameInput: document.getElementById("job-company-name"),
    jobCompanyLocationInput: document.getElementById("job-company-location"),
    jobAddressInput: document.getElementById("job-address"),
    jobDescriptionInput: document.getElementById("job-description"),
    jobRequirementsInput: document.getElementById("job-requirements"),
    cancelJobBtn: document.getElementById("cancel-job-btn"),
    submitJobBtn: document.getElementById("submit-job-btn"),
    jobFormTitle: document.getElementById("job-form-title"),
    
    // Chat UI
    activeChatsList: document.getElementById("active-chats-list"),
    chatWindowHeader: document.getElementById("chat-window-header"),
    chatPartnerAvatar: document.getElementById("chat-partner-avatar"),
    chatPartnerName: document.getElementById("chat-partner-name"),
    chatJobTitle: document.getElementById("chat-job-title"),
    chatMessagesFeed: document.getElementById("chat-messages-feed"),
    chatInputBar: document.getElementById("chat-input-bar"),
    chatMessageInput: document.getElementById("chat-message-input"),
    sendChatBtn: document.getElementById("send-chat-btn"),
    
    // Profile settings
    profileEditForm: document.getElementById("profile-edit-form"),
    profilePreviewPic: document.getElementById("profile-preview-pic"),
    profilePicFile: document.getElementById("profile-pic-file"),
    profileName: document.getElementById("profile-name"),
    profileEmail: document.getElementById("profile-email"),
    profilePhone: document.getElementById("profile-phone"),
    profileAge: document.getElementById("profile-age"),
    profileGender: document.getElementById("profile-gender"),
    profileEducation: document.getElementById("profile-education"),
    profileAddress: document.getElementById("profile-address"),
    profileIsStudent: document.getElementById("profile-is-student"),
    studentInputs: document.getElementById("student-inputs"),
    profileCollege: document.getElementById("profile-college"),
    profileIdCardFile: document.getElementById("profile-id-card"),
    profileIdCardPreview: document.getElementById("profile-id-card-preview"),
    studentIdPreviewBox: document.getElementById("student-id-preview-box"),
    
    // Rating Modal
    ratingModal: document.getElementById("rating-modal"),
    ratingForm: document.getElementById("rating-form"),
    ratingJobId: document.getElementById("rating-job-id"),
    ratingTargetUserId: document.getElementById("rating-target-user-id"),
    ratingTargetRole: document.getElementById("rating-target-role"),
    starSelects: document.querySelectorAll(".star-select"),
    closeRatingModal: document.getElementById("close-rating-modal"),
    ratingReviewText: document.getElementById("rating-review-text"),
    ratingModalTitle: document.getElementById("rating-modal-title"),
    
    // Student ID modal
    studentIdModal: document.getElementById("student-id-modal"),
    studentIdModalImage: document.getElementById("student-id-modal-image"),
    closeIdModal: document.getElementById("close-id-modal"),
    
    // Manual Auth Elements
    manualLoginForm: document.getElementById("manual-login-form"),
    manualSignupForm: document.getElementById("manual-signup-form"),
    showSignupBtn: document.getElementById("show-signup-btn"),
    showLoginBtn: document.getElementById("show-login-btn"),
    manualLoginBtn: document.getElementById("manual-login-btn"),
    manualSignupBtn: document.getElementById("manual-signup-btn"),
    loginEmail: document.getElementById("login-email"),
    loginPassword: document.getElementById("login-password"),
    signupName: document.getElementById("signup-name"),
    signupEmail: document.getElementById("signup-email"),
    signupPassword: document.getElementById("signup-password"),
    logoutBtn: document.getElementById("logout-btn"),
    profileWarningBanner: document.getElementById("profile-warning-banner"),
    
    toastContainer: document.getElementById("toast-container"),

    // Chat Photo Attachment & User Profile Modal
    chatImageFile: document.getElementById("chat-image-file"),
    chatAttachPhotoBtn: document.getElementById("chat-attach-photo-btn"),
    chatImagePreviewBadge: document.getElementById("chat-image-preview-badge"),
    clearChatImageBtn: document.getElementById("clear-chat-image-btn"),
    
    userProfileModal: document.getElementById("user-profile-modal"),
    closeUserProfileModal: document.getElementById("close-user-profile-modal"),
    viewProfileAvatar: document.getElementById("view-profile-avatar"),
    viewProfileName: document.getElementById("view-profile-name"),
    viewProfileBadge: document.getElementById("view-profile-badge"),
    viewProfileAge: document.getElementById("view-profile-age"),
    viewProfileGender: document.getElementById("view-profile-gender"),
    viewProfileEducation: document.getElementById("view-profile-education"),
    viewProfileCollege: document.getElementById("view-profile-college"),
    viewProfileAddress: document.getElementById("view-profile-address"),
    viewProfilePhone: document.getElementById("view-profile-phone"),
    viewProfileEmail: document.getElementById("view-profile-email"),
    viewProfileRating: document.getElementById("view-profile-rating")
};

// ================= OTP RESEND COUNTDOWN =================
// The countdown is driven by an absolute deadline rather than by decrementing a counter, so it
// stays correct when the tab is backgrounded (browsers throttle timers to once per minute) and
// it can be resumed after a page reload from the persisted deadline.
const OTP_RESEND_SECONDS = 30;
const OTP_DEADLINE_KEY = "otpResendDeadline";
let resendOtpInterval = null;

function renderResendLink() {
    const link = elements.resendLink;
    if (!link) return false;

    const deadline = Number(sessionStorage.getItem(OTP_DEADLINE_KEY) || 0);
    const remaining = Math.ceil((deadline - Date.now()) / 1000);

    if (remaining > 0) {
        link.textContent = `Resend in ${remaining}s`;
        link.classList.add("is-waiting");
        link.setAttribute("aria-disabled", "true");
        return true;
    }

    link.textContent = "Resend OTP";
    link.classList.remove("is-waiting");
    link.removeAttribute("aria-disabled");
    sessionStorage.removeItem(OTP_DEADLINE_KEY);
    return false;
}

function tickResendTimer() {
    if (!renderResendLink()) {
        clearInterval(resendOtpInterval);
        resendOtpInterval = null;
    }
}

function startResendOtpTimer(seconds = OTP_RESEND_SECONDS) {
    sessionStorage.setItem(OTP_DEADLINE_KEY, String(Date.now() + seconds * 1000));
    resumeResendOtpTimer();
}

function resumeResendOtpTimer() {
    if (resendOtpInterval) clearInterval(resendOtpInterval);
    if (renderResendLink()) {
        resendOtpInterval = setInterval(tickResendTimer, 500);
    }
}

function isResendOnCooldown() {
    return Number(sessionStorage.getItem(OTP_DEADLINE_KEY) || 0) > Date.now();
}

// A backgrounded tab may have skipped ticks; re-sync as soon as it becomes visible again.
document.addEventListener("visibilitychange", () => {
    if (!document.hidden && resendOtpInterval) tickResendTimer();
});

// ================= BUTTON LOADING STATE =================
// Gives every network-backed button instant visual feedback, so a slow (cold-start) API call
// no longer looks like a dead UI, and double-submits are impossible.
function setButtonLoading(btn, isLoading, loadingText) {
    if (!btn) return;
    if (isLoading) {
        if (btn.dataset.idleHtml === undefined) btn.dataset.idleHtml = btn.innerHTML;
        btn.disabled = true;
        btn.classList.add("is-loading");
        btn.innerHTML = `<span class="btn-spinner" aria-hidden="true"></span>${loadingText || "Please wait…"}`;
    } else {
        btn.disabled = false;
        btn.classList.remove("is-loading");
        if (btn.dataset.idleHtml !== undefined) {
            btn.innerHTML = btn.dataset.idleHtml;
            delete btn.dataset.idleHtml;
        }
    }
}

// ================= TOAST / NOTIFICATION UTILS =================
function showToast(title, body, duration = 6000) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.innerHTML = `
        <div class="toast-title">${title}</div>
        <div class="toast-body">${body}</div>
    `;
    elements.toastContainer.appendChild(toast);
    
    // Trigger slide in
    setTimeout(() => toast.classList.add("show"), 50);
    
    // Remove after duration
    setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 300);
    }, duration);
}

// ================= BASE API REQUEST HELPER =================
const API_TIMEOUT_MS = 25000;

async function apiFetch(endpoint, options = {}) {
    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {})
    };

    if (authToken) {
        headers["Authorization"] = `Bearer ${authToken}`;
    }

    // Without a timeout a hung request leaves the button spinning forever.
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs || API_TIMEOUT_MS);

    const base = options.baseUrl !== undefined ? options.baseUrl : API_BASE;
    let response;
    try {
        response = await fetch(`${base}${endpoint}`, {
            ...options,
            headers,
            signal: controller.signal
        });
    } catch (err) {
        if (err.name === "AbortError") {
            throw new Error("The server took too long to respond. Please try again.");
        }
        throw new Error("Could not reach the server. Check your connection and try again.");
    } finally {
        clearTimeout(timeoutId);
    }

    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        if (response.status === 401 && authToken) {
            performLogout();
        }
        throw new Error(errData.detail || "API request failed");
    }

    return response.json();
}

// The API runs on Lambda, so the first request of a session pays a cold start (plus a CORS
// preflight and a TLS handshake). Firing a cheap request as soon as the page loads moves that
// cost off the user's first real action — which is what made "Create one" and signup feel slow.
function warmUpBackend() {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10000);
    fetch(`${API_BASE}/api/health`, {
        method: "GET",
        signal: controller.signal,
        cache: "no-store"
    }).catch(() => { /* warm-up is best effort; failures are irrelevant */ });
}

// ================= AUTH PANEL SWITCHING =================
// Single place that decides which auth panel is on screen. Every panel is a sibling .auth-panel,
// so activating one always deactivates the others — no more login form bleeding into the OTP step.
function showAuthPanel(name) {
    document.querySelectorAll("#auth-view .auth-panel").forEach(panel => {
        panel.classList.toggle("active", panel.id === name);
    });
    elements.authView.scrollTop = 0;
}

// After sign-in/sign-up, route the user to the OTP step or straight into the app.
function routeAfterAuth(token, user) {
    authToken = token;
    currentUser = user;
    localStorage.setItem("authToken", token);
    localStorage.setItem("currentUser", JSON.stringify(user));
    if (user.phone_verified) {
        enterMainInterface();
    } else {
        showAuthPanel("otp-panel");
    }
}

// Clears the session (client-side + storage) and drops the user back on the auth view.
// Shared by the logout button and the automatic 401 handler in apiFetch.
function performLogout() {
    localStorage.removeItem("authToken");
    localStorage.removeItem("currentUser");
    sessionStorage.removeItem("otpPendingPhone");
    sessionStorage.removeItem(OTP_DEADLINE_KEY);
    authToken = null;
    currentUser = null;

    if (elements.mainView) elements.mainView.classList.remove("active");
    if (elements.authView) elements.authView.classList.add("active");
    showAuthPanel("google-login-panel");

    if (elements.otpVerifyGroup) elements.otpVerifyGroup.classList.add("hidden");
    if (elements.sendOtpBtn) elements.sendOtpBtn.classList.remove("hidden");
    if (elements.phoneNumberInput) elements.phoneNumberInput.value = "";
    if (elements.otpCodeInput) elements.otpCodeInput.value = "";
    if (elements.loginEmail) elements.loginEmail.value = "";
    if (elements.loginPassword) elements.loginPassword.value = "";
    if (elements.signupName) elements.signupName.value = "";
    if (elements.signupEmail) elements.signupEmail.value = "";
    if (elements.signupPassword) elements.signupPassword.value = "";
}

// ================= INITIALIZATION =================
document.addEventListener("DOMContentLoaded", async () => {
    setupEventListeners();
    applyThemeVariables();
    warmUpBackend();

    // Auto-restore login session: the token is only trusted after the backend confirms it's
    // still valid (a stale/expired token in localStorage must not grant access).
    const savedToken = localStorage.getItem("authToken");
    if (savedToken) {
        authToken = savedToken;
        try {
            const user = await apiFetch("/api/profile/me");
            currentUser = user;
            localStorage.setItem("currentUser", JSON.stringify(user));
            if (!currentUser.phone_verified) {
                showAuthPanel("otp-panel");
                restoreOtpPanelState();
            } else {
                enterMainInterface();
            }
        } catch (e) {
            performLogout();
        }
    }
});

// If the page is reloaded mid-verification, put the OTP entry step back and resume the countdown
// from its stored deadline instead of dropping the user back to a blank phone field.
function restoreOtpPanelState() {
    const pendingPhone = sessionStorage.getItem("otpPendingPhone");
    if (!pendingPhone) return;

    elements.phoneNumberInput.value = pendingPhone;
    elements.sendOtpBtn.classList.add("hidden");
    elements.otpVerifyGroup.classList.remove("hidden");
    resumeResendOtpTimer();
}

// ================= THEME MANAGER =================
function applyThemeVariables() {
    const root = document.documentElement;
    if (currentRole === "employee") {
        root.style.setProperty("--theme-primary", "var(--color-seek)");
        root.style.setProperty("--theme-primary-glow", "var(--color-seek-glow)");
        root.style.setProperty("--theme-gradient", "var(--color-seek-gradient)");
        elements.roleBadge.textContent = "Employee Mode";
        elements.roleBadge.className = "badge badge-seek";
        elements.roleToggleBtn.classList.remove("active");
        elements.seekMenuGroup.classList.remove("hidden");
        elements.hireMenuGroup.classList.add("hidden");
    } else {
        root.style.setProperty("--theme-primary", "var(--color-hire)");
        root.style.setProperty("--theme-primary-glow", "var(--color-hire-glow)");
        root.style.setProperty("--theme-gradient", "var(--color-hire-gradient)");
        elements.roleBadge.textContent = "Hiring Mode";
        elements.roleBadge.className = "badge badge-hire";
        elements.roleToggleBtn.classList.add("active");
        elements.seekMenuGroup.classList.add("hidden");
        elements.hireMenuGroup.classList.remove("hidden");
    }
}

// ================= GOOGLE SIGN IN =================
// Once the real Google button is rendered, the placeholder button is gone, so the busy state has
// to live on the container that holds Google's own (uncontrollable) iframe button.
function setGoogleBusy(busy) {
    const container = elements.googleSignInBtnContainer;
    if (!container) return;
    container.classList.toggle("is-busy", busy);
    container.setAttribute("aria-busy", busy ? "true" : "false");
}

async function handleGoogleCredentialResponse(response) {
    setGoogleBusy(true);
    try {
        const { token, user } = await apiFetch("/api/auth/google", {
            method: "POST",
            body: JSON.stringify({ credential: response.credential })
        });

        showToast("Google Sign-In Successful", `Welcome, ${user.name}!`);
        routeAfterAuth(token, user);
    } catch (err) {
        showToast("Google Sign-In Failed", err.message);
    } finally {
        setGoogleBusy(false);
    }
}

// Resolves true once the Google Identity Services SDK has actually executed.
// The SDK <script> is async, so on a cold cache it is usually still in flight when DOMContentLoaded
// fires. The old code tested `typeof google` once at that moment and, finding nothing, permanently
// wired up a dead placeholder button — which is why Google sign-in only worked after a reload
// (the second load served the SDK from cache, fast enough to win the race).
function whenGoogleReady(timeoutMs = 10000) {
    return new Promise(resolve => {
        if (window.google && window.google.accounts && window.google.accounts.id) {
            resolve(true);
            return;
        }

        const state = window.__gsiState__;
        if (state && state.failed) {
            resolve(false);
            return;
        }

        let settled = false;
        const finish = ok => {
            if (settled) return;
            settled = true;
            clearInterval(poll);
            clearTimeout(giveUp);
            resolve(ok && !!(window.google && window.google.accounts && window.google.accounts.id));
        };

        // Primary signal: the onload/onerror hooks installed in index.html.
        if (state) state.waiters.push(finish);

        // Fallbacks, in case the SDK was already loading before those hooks ran, or an
        // extension/ad-blocker swallows the load event.
        const poll = setInterval(() => {
            if (window.google && window.google.accounts && window.google.accounts.id) finish(true);
        }, 100);
        const giveUp = setTimeout(() => finish(false), timeoutMs);
    });
}

async function initGoogleSignIn() {
    const placeholder = elements.googleSignInBtn;
    const container = elements.googleSignInBtnContainer;
    const label = elements.googleSignInBtnLabel;
    if (!placeholder || !container) return;

    const configured = GOOGLE_CLIENT_ID &&
        GOOGLE_CLIENT_ID !== "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com";

    if (!configured) {
        if (label) label.textContent = "Google Sign-In unavailable";
        return;
    }

    const ready = await whenGoogleReady();

    if (!ready) {
        // SDK never arrived (offline, blocked, or third-party scripts disabled).
        // Leave a truthful, actionable message instead of a button that does nothing.
        if (label) label.textContent = "Google Sign-In unavailable";
        placeholder.disabled = false;
        placeholder.addEventListener("click", () => {
            showToast(
                "Google Sign-In unavailable",
                "Google's sign-in service could not be loaded. Please sign in with your email and password, or disable any script blocker and reload."
            );
        });
        return;
    }

    google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleGoogleCredentialResponse,
        auto_select: false,
        cancel_on_tap_outside: true
    });

    // Render Google's own button into the placeholder's container, then swap the placeholder out.
    // Google's rendered button is the reliable entry point; id.prompt() (One Tap) silently no-ops
    // whenever it is in a cooldown or the browser suppresses third-party prompts.
    const realBtn = document.createElement("div");
    realBtn.id = "google-real-btn";
    realBtn.className = "google-real-btn";
    container.appendChild(realBtn);

    google.accounts.id.renderButton(realBtn, {
        type: "standard",
        theme: "filled_black",
        size: "large",
        text: "signin_with",
        shape: "pill",
        logo_alignment: "left",
        width: Math.min(360, Math.max(200, Math.floor(container.clientWidth || 320)))
    });

    placeholder.remove();

    // One Tap is an optional convenience on top of the button, never the only way in.
    if (!currentUser) {
        try { google.accounts.id.prompt(); } catch (e) { /* One Tap is best effort */ }
    }
}

function resizeAndCompressImage(file, maxWidth, maxHeight, quality, callback) {
    const reader = new FileReader();
    reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement("canvas");
            let width = img.width;
            let height = img.height;

            if (width > height) {
                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }
            } else {
                if (height > maxHeight) {
                    width = Math.round((width * maxHeight) / height);
                    height = maxHeight;
                }
            }

            canvas.width = width;
            canvas.height = height;

            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, width, height);

            // Convert to JPEG format with specified quality (0.0 to 1.0)
            const dataUrl = canvas.toDataURL("image/jpeg", quality);
            callback(dataUrl);
        };
        img.src = event.target.result;
    };
    reader.readAsDataURL(file);
}

function setupEventListeners() {
    document.querySelectorAll(".password-toggle-btn").forEach(btn => {
        const toggle = () => {
            const input = document.getElementById(btn.getAttribute("data-target"));
            const reveal = input.type === "password";
            input.type = reveal ? "text" : "password";
            btn.textContent = reveal ? "🙈" : "👁️";
            btn.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
        };
        btn.addEventListener("click", toggle);
        btn.addEventListener("keydown", e => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggle();
            }
        });
    });

    // Kicked off without awaiting: it resolves whenever the Google SDK finishes loading, and must
    // not hold up wiring the rest of the page's listeners.
    initGoogleSignIn();

    if (elements.showSignupBtn) {
        elements.showSignupBtn.addEventListener("click", (e) => {
            e.preventDefault();
            elements.manualLoginForm.classList.add("hidden");
            elements.manualSignupForm.classList.remove("hidden");
            elements.signupName.focus({ preventScroll: true });
        });
    }

    if (elements.showLoginBtn) {
        elements.showLoginBtn.addEventListener("click", (e) => {
            e.preventDefault();
            elements.manualSignupForm.classList.add("hidden");
            elements.manualLoginForm.classList.remove("hidden");
            elements.loginEmail.focus({ preventScroll: true });
        });
    }

    // Enter should submit the auth forms rather than doing nothing.
    [elements.loginEmail, elements.loginPassword].forEach(input => {
        if (input) input.addEventListener("keydown", e => {
            if (e.key === "Enter") elements.manualLoginBtn.click();
        });
    });
    [elements.signupName, elements.signupEmail, elements.signupPassword].forEach(input => {
        if (input) input.addEventListener("keydown", e => {
            if (e.key === "Enter") elements.manualSignupBtn.click();
        });
    });
    if (elements.phoneNumberInput) {
        elements.phoneNumberInput.addEventListener("keydown", e => {
            if (e.key === "Enter") elements.sendOtpBtn.click();
        });
    }
    if (elements.otpCodeInput) {
        elements.otpCodeInput.addEventListener("keydown", e => {
            if (e.key === "Enter") elements.verifyOtpBtn.click();
        });
    }

    if (elements.manualLoginBtn) {
        elements.manualLoginBtn.addEventListener("click", async () => {
            const email = elements.loginEmail.value.trim();
            const password = elements.loginPassword.value.trim();

            if (!email || !password) {
                showToast("Invalid Input", "Please fill in all fields.");
                return;
            }

            setButtonLoading(elements.manualLoginBtn, true, "Signing in…");
            try {
                const { token, user } = await apiFetch("/api/auth/login", {
                    method: "POST",
                    body: JSON.stringify({ email, password })
                });

                showToast("Login Successful", `Welcome, ${user.name}!`);
                routeAfterAuth(token, user);
            } catch (err) {
                showToast("Login Failed", err.message);
            } finally {
                setButtonLoading(elements.manualLoginBtn, false);
            }
        });
    }

    if (elements.manualSignupBtn) {
        elements.manualSignupBtn.addEventListener("click", async () => {
            const name = elements.signupName.value.trim();
            const email = elements.signupEmail.value.trim();
            const password = elements.signupPassword.value.trim();

            if (!name || !email || !password) {
                showToast("Invalid Input", "Please fill in all fields.");
                return;
            }

            setButtonLoading(elements.manualSignupBtn, true, "Creating account…");
            try {
                const { token, user } = await apiFetch("/api/auth/register", {
                    method: "POST",
                    body: JSON.stringify({ name, email, password })
                });

                showToast("Account Created", `Welcome, ${user.name}! Please verify your phone number.`);
                routeAfterAuth(token, user);
            } catch (err) {
                showToast("Registration Failed", err.message);
            } finally {
                setButtonLoading(elements.manualSignupBtn, false);
            }
        });
    }


    // Shared by the "Send OTP" button and the "Resend OTP" link.
    async function requestOtp(triggerBtn, loadingText) {
        const phone = elements.phoneNumberInput.value.trim();
        if (!/^\d{10}$/.test(phone)) {
            showToast("Invalid Input", "Please enter a valid 10-digit mobile number.");
            return;
        }

        setButtonLoading(triggerBtn, true, loadingText);
        try {
            await apiFetch("/api/auth/otp/send", {
                method: "POST",
                body: JSON.stringify({ phone })
            });

            showToast("OTP Sent", "A 6-digit verification code has been sent to your phone.");

            // Remember the pending phone so a reload can restore this step (see restoreOtpPanelState).
            sessionStorage.setItem("otpPendingPhone", phone);
            elements.sendOtpBtn.classList.add("hidden");
            elements.otpVerifyGroup.classList.remove("hidden");
            elements.otpCodeInput.focus({ preventScroll: true });
            startResendOtpTimer();
        } catch (err) {
            showToast("OTP Send Failed", err.message);
        } finally {
            setButtonLoading(triggerBtn, false);
        }
    }

    if (elements.sendOtpBtn) {
        elements.sendOtpBtn.addEventListener("click", () => {
            requestOtp(elements.sendOtpBtn, "Sending OTP…");
        });
    }

    if (elements.verifyOtpBtn) {
        elements.verifyOtpBtn.addEventListener("click", async () => {
            const phone = elements.phoneNumberInput.value.trim();
            const code = elements.otpCodeInput.value.trim();

            if (!code) {
                showToast("Verification Failed", "Please enter the OTP sent to your phone.");
                return;
            }

            setButtonLoading(elements.verifyOtpBtn, true, "Verifying…");
            try {
                const response = await apiFetch("/api/auth/otp/verify", {
                    method: "POST",
                    body: JSON.stringify({ phone, code })
                });

                currentUser = response.user;
                localStorage.setItem("currentUser", JSON.stringify(currentUser));
                sessionStorage.removeItem("otpPendingPhone");
                sessionStorage.removeItem(OTP_DEADLINE_KEY);
                showToast("Phone Verified", "Mobile number verified successfully!");
                enterMainInterface();
            } catch (err) {
                showToast("Verification Error", err.message);
            } finally {
                setButtonLoading(elements.verifyOtpBtn, false);
            }
        });
    }

    if (elements.resendLink) {
        const resend = async () => {
            if (isResendOnCooldown()) return;
            // The link is not a <button>, so it gets its own inline busy state. Marking it
            // "waiting" also blocks a second tap while the request is in flight.
            elements.resendLink.textContent = "Sending…";
            elements.resendLink.classList.add("is-waiting");
            await requestOtp(null, null);
            // requestOtp starts the countdown on success; on failure, restore the tappable link.
            if (!isResendOnCooldown()) renderResendLink();
        };
        elements.resendLink.addEventListener("click", resend);
        elements.resendLink.addEventListener("keydown", e => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                resend();
            }
        });
    }

    // Lets the user correct a mistyped number without reloading the page.
    if (elements.changePhoneBtn) {
        elements.changePhoneBtn.addEventListener("click", () => {
            sessionStorage.removeItem("otpPendingPhone");
            sessionStorage.removeItem(OTP_DEADLINE_KEY);
            if (resendOtpInterval) {
                clearInterval(resendOtpInterval);
                resendOtpInterval = null;
            }
            elements.otpVerifyGroup.classList.add("hidden");
            elements.sendOtpBtn.classList.remove("hidden");
            elements.otpCodeInput.value = "";
            elements.phoneNumberInput.focus({ preventScroll: true });
        });
    }

    elements.menuItems.forEach(item => {
        item.addEventListener("click", (e) => {
            e.preventDefault();
            const target = item.getAttribute("data-target");
            switchSubview(target);
        });
    });

    if (elements.logoutBtn) {
        elements.logoutBtn.addEventListener("click", (e) => {
            e.preventDefault();
            performLogout();
            showToast("Signed Out", "You have been successfully signed out.");
        });
    }

    if (elements.roleToggleBtn) {
        elements.roleToggleBtn.addEventListener("click", async () => {
            if (!isProfileComplete()) {
                showToast("Profile Incomplete", "Please complete your profile details before switching roles.", 6000);
                return;
            }
            if (currentRole === "employee") {
                try {
                    await apiFetch("/api/profile/start-hiring", { method: "POST" });
                    currentRole = "employer";
                    currentUser.role = "both";
                    localStorage.setItem("currentUser", JSON.stringify(currentUser));
                    switchSubview("employer-dashboard");
                    showToast("Employer Mode Enabled", "You can now post jobs and view applicant details.");
                } catch (err) {
                    showToast("Hiring Activation Error", err.message);
                }
            } else {
                currentRole = "employee";
                switchSubview("employee-home");
                showToast("Employee Mode Activated", "Browse and apply to nearby part-time jobs.");
            }
            applyThemeVariables();
            updateProfileDisplay();
        });
    }

    if (elements.searchJobsBtn) {
        elements.searchJobsBtn.addEventListener("click", () => {
            searchFilter = elements.jobSearchInput.value.trim();
            locationFilter = elements.jobLocationInput.value.trim();
            loadAllJobs();
        });
    }

    if (elements.loadMoreJobsBtn) {
        elements.loadMoreJobsBtn.addEventListener("click", () => loadAllJobs(true));
    }

    if (elements.loadMoreApplicationsBtn) {
        elements.loadMoreApplicationsBtn.addEventListener("click", () => loadMyApplications(true));
    }

    if (elements.jobSearchInput) {
        elements.jobSearchInput.addEventListener("keypress", (e) => {
            if (e.key === "Enter") elements.searchJobsBtn.click();
        });
    }

    if (elements.jobLocationInput) {
        elements.jobLocationInput.addEventListener("keypress", (e) => {
            if (e.key === "Enter") elements.searchJobsBtn.click();
        });
    }

    if (elements.categoryCards.length) {
        elements.categoryCards.forEach(card => {
            card.addEventListener("click", () => {
                elements.categoryCards.forEach(c => c.classList.remove("active"));
                card.classList.add("active");
                activeCategory = card.getAttribute("data-category");
                loadAllJobs();
            });
        });
    }

    if (elements.closeDrawerBtn) {
        elements.closeDrawerBtn.addEventListener("click", closeDrawer);
    }
    if (elements.drawerOverlay) {
        elements.drawerOverlay.addEventListener("click", closeDrawer);
    }

    if (elements.drawerApplyBtn) {
        elements.drawerApplyBtn.addEventListener("click", async () => {
            const jobId = elements.drawerApplyBtn.getAttribute("data-job-id");
            try {
                const res = await apiFetch("/api/applications/apply", {
                    method: "POST",
                    body: JSON.stringify({ job_id: jobId })
                });
                showToast("Applied Successfully", res.message);
                closeDrawer();
                switchSubview("my-applications");
            } catch (err) {
                showToast("Apply Failed", err.message);
            }
        });
    }

    if (elements.drawerChatBtn) {
        elements.drawerChatBtn.addEventListener("click", () => {
            const employerId = elements.drawerChatBtn.getAttribute("data-employer-id");
            const jobId = elements.drawerChatBtn.getAttribute("data-job-id");
            const jobTitle = elements.drawerJobTitle.textContent;
            const employerName = elements.drawerEmployerName.textContent;
            const employerPic = elements.drawerEmployerImg.src;

            closeDrawer();
            switchSubview("chats-view");
            openChatSession(jobId, employerId, employerName, jobTitle, employerPic);
        });
    }

    if (elements.postJobForm) {
        elements.postJobForm.addEventListener("submit", async (e) => {
            e.preventDefault();

            const payload = {
                title: elements.jobTitleInput.value.trim(),
                category: elements.jobCategorySelect.value,
                description: elements.jobDescriptionInput.value.trim(),
                requirements: elements.jobRequirementsInput.value.trim(),
                payment: parseFloat(elements.jobPaymentInput.value),
                payment_type: elements.jobPaymentTypeSelect.value,
                type_of_work: elements.jobTypeWorkSelect.value,
                contact: elements.jobContactInput.value.trim(),
                company_name: elements.jobCompanyNameInput.value.trim(),
                company_location: elements.jobCompanyLocationInput.value.trim(),
                address: elements.jobAddressInput.value.trim(),
                location: elements.jobCompanyLocationInput.value.trim(),
            };

            try {
                await apiFetch("/api/jobs/post", {
                    method: "POST",
                    body: JSON.stringify(payload)
                });
                showToast("Success", "Your job post is now live!");
                elements.postJobForm.reset();
                switchSubview("employer-dashboard");
            } catch (err) {
                showToast("Job Post Failed", err.message);
            }
        });
    }

    if (elements.cancelJobBtn) {
        elements.cancelJobBtn.addEventListener("click", () => {
            elements.postJobForm.reset();
            switchSubview("employer-dashboard");
        });
    }

    if (elements.repostBtn) {
        elements.repostBtn.addEventListener("click", async () => {
            const jobId = elements.repostSelector.value;
            if (!jobId) {
                showToast("Select a Job", "Please select a previous job listing to repost.");
                return;
            }

            try {
                const { items: myPosted } = await apiFetch("/api/jobs/my-posts?limit=100");
                const job = myPosted.find(j => j.id === jobId);

                if (job) {
                    elements.jobTitleInput.value = job.title;
                    elements.jobCategorySelect.value = job.category;
                    elements.jobPaymentInput.value = job.payment;
                    elements.jobPaymentTypeSelect.value = job.payment_type;
                    elements.jobTypeWorkSelect.value = job.type_of_work;
                    elements.jobContactInput.value = job.contact;
                    elements.jobCompanyNameInput.value = job.company_name;
                    elements.jobCompanyLocationInput.value = job.company_location;
                    elements.jobAddressInput.value = job.address;
                    elements.jobDescriptionInput.value = job.description;
                    elements.jobRequirementsInput.value = job.requirements;

                    switchSubview("post-job-view");
                    showToast("Job Loaded", "Review details and click Post Job to submit.");
                }
            } catch (err) {
                showToast("Error Loading Job", err.message);
            }
        });
    }

    if (elements.profileIsStudent) {
        elements.profileIsStudent.addEventListener("change", (e) => {
            if (e.target.checked) {
                elements.studentInputs.classList.remove("hidden");
            } else {
                elements.studentInputs.classList.add("hidden");
            }
        });
    }

    if (elements.profileIdCardFile) {
        elements.profileIdCardFile.addEventListener("change", (e) => {
            const file = e.target.files[0];
            if (file) {
                resizeAndCompressImage(file, 600, 600, 0.7, (compressedDataUrl) => {
                    elements.profileIdCardPreview.src = compressedDataUrl;
                    elements.studentIdPreviewBox.classList.remove("hidden");
                });
            }
        });
    }

    if (elements.profilePicFile) {
        elements.profilePicFile.addEventListener("change", (e) => {
            const file = e.target.files[0];
            if (file) {
                resizeAndCompressImage(file, 150, 150, 0.7, (compressedDataUrl) => {
                    elements.profilePreviewPic.src = compressedDataUrl;
                });
            }
        });
    }

    if (elements.profileEditForm) {
        elements.profileEditForm.addEventListener("submit", async (e) => {
            e.preventDefault();

            const payload = {
                phone: elements.profilePhone.value,
                address: elements.profileAddress.value.trim(),
                education: elements.profileEducation.value.trim(),
                age: parseInt(elements.profileAge.value),
                gender: elements.profileGender.value,
                college_name: elements.profileCollege.value.trim(),
                is_student: elements.profileIsStudent.checked,
                student_id_card: elements.profileIdCardPreview.src.startsWith("data:") ? elements.profileIdCardPreview.src : null,
                profile_picture: elements.profilePreviewPic.src
            };

            try {
                const updatedUser = await apiFetch("/api/profile/update", {
                    method: "PUT",
                    body: JSON.stringify(payload)
                });

                currentUser = updatedUser;
                localStorage.setItem("currentUser", JSON.stringify(currentUser));
                showToast("Profile Updated", "Your profile details have been saved.");
                updateProfileDisplay();

                if (isProfileComplete()) {
                    if (elements.profileWarningBanner) {
                        elements.profileWarningBanner.classList.add("hidden");
                    }
                    showToast("Features Unlocked", "Profile complete! You can now apply for jobs and switch roles.", 6000);
                    if (currentRole === "employee") {
                        switchSubview("employee-home");
                    } else {
                        switchSubview("employer-dashboard");
                    }
                }
            } catch (err) {
                showToast("Update Failed", err.message);
            }
        });
    }

    if (elements.starSelects.length) {
        elements.starSelects.forEach(star => {
            star.addEventListener("click", () => {
                const val = parseInt(star.getAttribute("data-value"));
                selectedRatingStars = val;

                elements.starSelects.forEach(s => {
                    const sVal = parseInt(s.getAttribute("data-value"));
                    if (sVal <= val) {
                        s.classList.add("active");
                    } else {
                        s.classList.remove("active");
                    }
                });
            });
        });
    }

    if (elements.closeRatingModal) {
        elements.closeRatingModal.addEventListener("click", () => {
            elements.ratingModal.classList.remove("active");
        });
    }

    if (elements.ratingForm) {
        elements.ratingForm.addEventListener("submit", async (e) => {
            e.preventDefault();

            const payload = {
                job_id: elements.ratingJobId.value,
                target_user_id: elements.ratingTargetUserId.value,
                rating: selectedRatingStars,
                review: elements.ratingReviewText.value.trim(),
                role: elements.ratingTargetRole.value
            };

            try {
                await apiFetch("/api/ratings/submit", {
                    method: "POST",
                    body: JSON.stringify(payload)
                });
                showToast("Thank You", "Your rating has been submitted.");
                elements.ratingModal.classList.remove("active");

                if (currentRole === "employee") {
                    loadMyApplications();
                } else {
                    loadEmployerDashboard();
                }
            } catch (err) {
                showToast("Submit Rating Failed", err.message);
            }
        });
    }

    if (elements.closeIdModal) {
        elements.closeIdModal.addEventListener("click", () => {
            elements.studentIdModal.classList.remove("active");
        });
    }

    if (elements.sendChatBtn) {
        elements.sendChatBtn.addEventListener("click", sendChatMessage);
    }
    if (elements.chatMessageInput) {
        elements.chatMessageInput.addEventListener("keypress", (e) => {
            if (e.key === "Enter") sendChatMessage();
        });
    }

    const mobileMenuToggle = document.getElementById("mobile-menu-toggle");
    const sidebarBackdrop = document.getElementById("sidebar-backdrop");
    const sidebar = document.querySelector(".sidebar");

    if (mobileMenuToggle && sidebarBackdrop && sidebar) {
        mobileMenuToggle.addEventListener("click", () => {
            sidebar.classList.add("active");
            sidebarBackdrop.classList.add("active");
        });

        sidebarBackdrop.addEventListener("click", () => {
            sidebar.classList.remove("active");
            sidebarBackdrop.classList.remove("active");
        });

        sidebar.querySelectorAll(".menu-item").forEach(item => {
            item.addEventListener("click", () => {
                sidebar.classList.remove("active");
                sidebarBackdrop.classList.remove("active");
            });
        });
    }

    if (elements.closeUserProfileModal) {
        elements.closeUserProfileModal.addEventListener("click", () => {
            elements.userProfileModal.classList.remove("active");
        });
    }

    if (elements.chatWindowHeader) {
        elements.chatWindowHeader.addEventListener("click", () => {
            if (activeChatPartnerId) {
                openUserProfileModal(activeChatPartnerId);
            }
        });
    }

    if (elements.chatAttachPhotoBtn && elements.chatImageFile) {
        elements.chatAttachPhotoBtn.addEventListener("click", () => {
            elements.chatImageFile.click();
        });

        elements.chatImageFile.addEventListener("change", (e) => {
            const file = e.target.files[0];
            if (file) {
                resizeAndCompressImage(file, 600, 600, 0.7, (compressedDataUrl) => {
                    currentChatAttachedImageBase64 = compressedDataUrl;
                    if (elements.chatImagePreviewBadge) {
                        elements.chatImagePreviewBadge.classList.remove("hidden");
                    }
                });
            }
        });
    }

    if (elements.clearChatImageBtn) {
        elements.clearChatImageBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            currentChatAttachedImageBase64 = null;
            if (elements.chatImagePreviewBadge) {
                elements.chatImagePreviewBadge.classList.add("hidden");
            }
            if (elements.chatImageFile) {
                elements.chatImageFile.value = "";
            }
        });
    }
}

// ================= INTERFACE ENTRY & STATE HANDLERS =================
function isProfileComplete() {
    if (!currentUser) return false;
    const hasName = currentUser.name && currentUser.name.trim().length > 0;
    const hasAge = currentUser.age && parseInt(currentUser.age) >= 16;
    const hasEducation = currentUser.education && currentUser.education.trim().length > 0;
    const hasAddress = currentUser.address && currentUser.address.trim().length > 0;
    const hasStudentCollege = !currentUser.is_student || (currentUser.college_name && currentUser.college_name.trim().length > 0);
    
    return !!(hasName && hasAge && hasEducation && hasAddress && hasStudentCollege);
}

function enterMainInterface() {
    elements.authView.classList.remove("active");
    elements.mainView.classList.add("active");
    
    // Setup Profile Screen details
    updateProfileDisplay();
    
    if (!isProfileComplete()) {
        switchSubview("profile-view");
        showToast("Profile Incomplete", "Please complete your profile details (Age, Highest Qualification, and Address) before using the portal.", 10000);
    } else {
        switchSubview("employee-home");
    }
}

function updateProfileDisplay() {
    if (!currentUser) return;
    
    // Sidebar details
    elements.sidebarUserAvatar.src = currentUser.profile_picture || DEFAULT_AVATAR;
    elements.sidebarUserName.textContent = currentUser.name;
    
    const roleRating = currentRole === "employee" 
        ? currentUser.rating_as_employee 
        : currentUser.rating_as_employer;
        
    elements.sidebarUserRating.textContent = roleRating.toFixed(1);
    
    // Load to Profile form
    elements.profilePreviewPic.src = currentUser.profile_picture || DEFAULT_AVATAR;
    elements.profileName.value = currentUser.name;
    elements.profileEmail.value = currentUser.email;
    elements.profilePhone.value = currentUser.phone;
    elements.profileAge.value = currentUser.age || "";
    elements.profileGender.value = currentUser.gender || "Male";
    elements.profileEducation.value = currentUser.education || "";
    elements.profileAddress.value = currentUser.address || "";
    elements.profileIsStudent.checked = currentUser.is_student;
    
    // Lock specific fields (name, age, phone, email) once saved to prevent fraud.
    // Address, qualification, gender, college name, student status, and images remain editable.
    const hasNameSaved = !!(currentUser.name && currentUser.name.trim().length > 0);
    const hasAgeSaved = !!(currentUser.age && parseInt(currentUser.age) > 0);
    
    elements.profileName.disabled = hasNameSaved;
    elements.profileAge.disabled = hasAgeSaved;
    elements.profilePhone.disabled = true; // Always verified via OTP and locked
    elements.profileEmail.disabled = true; // Always verified via login and locked
    
    elements.profileGender.disabled = false;
    elements.profileEducation.disabled = false;
    elements.profileAddress.disabled = false;
    elements.profileIsStudent.disabled = false;
    elements.profileCollege.disabled = false;
    elements.profileIdCardFile.disabled = false;
    elements.profilePicFile.disabled = false;
    
    if (currentUser.is_student) {
        elements.studentInputs.classList.remove("hidden");
        elements.profileCollege.value = currentUser.college_name || "";
        if (currentUser.student_id_card) {
            elements.profileIdCardPreview.src = currentUser.student_id_card;
            elements.studentIdPreviewBox.classList.remove("hidden");
        }
    } else {
        elements.studentInputs.classList.add("hidden");
    }
}

async function openUserProfileModal(userId) {
    if (!userId) return;
    try {
        const user = await apiFetch(`/api/profile/user/${userId}`);
        elements.viewProfileAvatar.src = user.profile_picture || DEFAULT_AVATAR;
        elements.viewProfileName.textContent = user.name || "N/A";
        elements.viewProfileBadge.textContent = user.role === "both" ? "Employer / Employee" : (user.role === "employer" ? "Employer" : "Employee");
        elements.viewProfileBadge.className = user.role === "employer" ? "badge badge-hire" : "badge badge-seek";
        elements.viewProfileAge.textContent = user.age ? `${user.age} yrs` : "Not specified";
        elements.viewProfileGender.textContent = user.gender || "Not specified";
        elements.viewProfileEducation.textContent = user.education || "Not specified";
        elements.viewProfileCollege.textContent = user.is_student ? (user.college_name || "Student") : "N/A";
        elements.viewProfileAddress.textContent = user.address || "Not specified";
        elements.viewProfilePhone.textContent = user.phone || "Not specified";
        elements.viewProfileEmail.textContent = user.email || "Not specified";
        
        const rating = user.role === "employer" ? (user.rating_as_employer || 5.0) : (user.rating_as_employee || 5.0);
        elements.viewProfileRating.textContent = `★ ${parseFloat(rating).toFixed(1)}`;

        elements.userProfileModal.classList.add("active");
    } catch (err) {
        showToast("Profile Unavailable", err.message || "Failed to load user profile");
    }
}

// ================= SUBVIEW SWITCHER =================
function switchSubview(targetViewId) {
    const complete = isProfileComplete();
    
    // Toggle warning banner display
    if (elements.profileWarningBanner) {
        if (!complete) {
            elements.profileWarningBanner.classList.remove("hidden");
        } else {
            elements.profileWarningBanner.classList.add("hidden");
        }
    }
    
    // Block access if profile is incomplete
    if (!complete && targetViewId !== "profile-view") {
        showToast("Profile Incomplete", "Please complete your profile details to unlock this section.", 6000);
        targetViewId = "profile-view";
    }

    // Clear chat timer if navigating away from chats
    if (targetViewId !== "chats-view" && chatPollingTimer) {
        clearInterval(chatPollingTimer);
        chatPollingTimer = null;
    }
    
    // Toggle subviews
    Object.keys(elements.subviews).forEach(id => {
        if (id === targetViewId) {
            elements.subviews[id].classList.add("active");
        } else {
            elements.subviews[id].classList.remove("active");
        }
    });
    
    // Update header title
    const navItem = Array.from(elements.menuItems).find(item => item.getAttribute("data-target") === targetViewId);
    if (navItem) {
        elements.viewTitle.textContent = navItem.innerText.trim();
        elements.menuItems.forEach(i => i.classList.remove("active"));
        navItem.classList.add("active");
    }
    
    // Trigger view load events
    if (targetViewId === "employee-home") {
        loadAllJobs();
    } else if (targetViewId === "my-applications") {
        loadMyApplications();
    } else if (targetViewId === "employer-dashboard") {
        loadEmployerDashboard();
    } else if (targetViewId === "chats-view") {
        loadActiveChats();
    }
}

// ================= SEEKER: JOB LIST & CATEGORIES =================
async function loadAllJobs(append = false) {
    if (append && !jobsNextCursor) return;

    const params = ["limit=20"];
    if (activeCategory && activeCategory !== "all") {
        params.push(`category=${encodeURIComponent(activeCategory)}`);
    }
    if (locationFilter) {
        params.push(`location=${encodeURIComponent(locationFilter)}`);
    }
    if (append && jobsNextCursor) {
        params.push(`cursor=${encodeURIComponent(jobsNextCursor)}`);
    }
    const endpoint = `/api/jobs/all?${params.join("&")}`;

    if (append) setButtonLoading(elements.loadMoreJobsBtn, true, "Loading…");
    try {
        const { items, next_cursor } = await apiFetch(endpoint);
        allJobs = append ? allJobs.concat(items) : items;
        jobsNextCursor = next_cursor;

        // Filter locally by search terms (only within currently loaded pages)
        let filtered = allJobs;
        if (searchFilter) {
            const query = searchFilter.toLowerCase();
            filtered = allJobs.filter(j =>
                j.title.toLowerCase().includes(query) ||
                j.company_name.toLowerCase().includes(query) ||
                j.description.toLowerCase().includes(query)
            );
        }

        renderJobsGrid(filtered);
        elements.loadMoreJobsBtn.style.display = jobsNextCursor ? "block" : "none";
    } catch (err) {
        showToast("Error Fetching Jobs", err.message);
    } finally {
        if (append) setButtonLoading(elements.loadMoreJobsBtn, false);
    }
}

function renderJobsGrid(jobs) {
    elements.jobsCount.textContent = `${jobs.length} jobs available`;
    elements.jobsList.innerHTML = "";
    
    if (jobs.length === 0) {
        elements.jobsList.innerHTML = `
            <div class="chat-intro-placeholder" style="grid-column: 1 / -1; padding: 40px 0;">
                <div class="placeholder-icon">🔍</div>
                <h4>No Jobs Found</h4>
                <p>Try clearing filters or search in a different location.</p>
            </div>
        `;
        return;
    }
    
    jobs.forEach(job => {
        const card = document.createElement("div");
        card.className = "job-card";
        card.innerHTML = `
            <div class="job-card-header">
                <div>
                    <span class="job-card-category">${job.category}</span>
                    <h4 class="job-card-title">${job.title}</h4>
                </div>
                <div>
                    <span class="job-card-pay">₹${job.payment}</span>
                    <span class="job-card-pay-type">per ${job.payment_type}</span>
                </div>
            </div>
            
            <div class="job-card-employer" style="cursor: pointer;" title="Click to view employer profile">
                <img src="${job.employer_picture || DEFAULT_AVATAR}" alt="Avatar">
                <div>
                    <div class="job-card-employer-name">${job.company_name}</div>
                    <div class="job-card-employer-rating">
                        ★ ${job.employer_rating.toFixed(1)} 
                        <span style="color: var(--text-muted); font-size:10px;">(${job.employer_ratings_count})</span>
                    </div>
                </div>
            </div>
            
            <div class="job-card-footer">
                <span class="badge badge-seek">${job.type_of_work}</span>
                <div class="job-card-meta">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                    <span>${job.location}</span>
                </div>
            </div>
        `;
        
        card.querySelector(".job-card-employer").addEventListener("click", (e) => {
            e.stopPropagation();
            openUserProfileModal(job.employer_id);
        });

        card.addEventListener("click", () => openDrawer(job));
        elements.jobsList.appendChild(card);
    });
}

// ================= JOB DRAWER =================
function openDrawer(job) {
    elements.drawerJobTitle.textContent = job.title;
    elements.drawerPaymentVal.textContent = `₹${job.payment}`;
    elements.drawerPaymentTypeVal.textContent = `per ${job.payment_type}`;
    elements.drawerWorkTypeBadge.textContent = job.type_of_work;
    elements.drawerCategoryBadge.textContent = job.category;
    elements.drawerJobDesc.textContent = job.description;
    elements.drawerJobReqs.textContent = job.requirements || "None specified";
    
    elements.drawerEmployerImg.src = job.employer_picture || DEFAULT_AVATAR;
    elements.drawerCompanyName.textContent = job.company_name;
    elements.drawerEmployerName.textContent = job.employer_name;
    elements.drawerEmployerRating.textContent = job.employer_rating.toFixed(1);
    elements.drawerEmployerRatingsCount.textContent = `(${job.employer_ratings_count} reviews)`;
    
    elements.drawerJobLocation.textContent = job.location;
    elements.drawerCompanyLocation.textContent = job.company_location;
    elements.drawerJobAddress.textContent = job.address;
    elements.drawerJobContact.textContent = job.contact;
    
    // Set IDs on actions
    elements.drawerApplyBtn.setAttribute("data-job-id", job.id);
    elements.drawerChatBtn.setAttribute("data-job-id", job.id);
    elements.drawerChatBtn.setAttribute("data-employer-id", job.employer_id);
    
    // Disable apply button if owner
    if (job.employer_id === currentUser.id) {
        elements.drawerApplyBtn.disabled = true;
        elements.drawerApplyBtn.textContent = "Your Posting";
    } else {
        elements.drawerApplyBtn.disabled = false;
        elements.drawerApplyBtn.textContent = "Apply Now";
    }
    
    elements.jobDetailsDrawer.classList.add("active");
}

function closeDrawer() {
    elements.jobDetailsDrawer.classList.remove("active");
}

// ================= SEEKER: MY APPLICATIONS =================
async function loadMyApplications(append = false) {
    if (append && !applicationsNextCursor) return;

    const params = ["limit=20"];
    if (append && applicationsNextCursor) {
        params.push(`cursor=${encodeURIComponent(applicationsNextCursor)}`);
    }

    if (append) setButtonLoading(elements.loadMoreApplicationsBtn, true, "Loading…");
    try {
        const { items, next_cursor } = await apiFetch(`/api/applications/my-applications?${params.join("&")}`);
        myApplications = append ? myApplications.concat(items) : items;
        applicationsNextCursor = next_cursor;

        renderApplicationsList(myApplications);
        elements.loadMoreApplicationsBtn.style.display = applicationsNextCursor ? "block" : "none";
    } catch (err) {
        showToast("Error Fetching Applications", err.message);
    } finally {
        if (append) setButtonLoading(elements.loadMoreApplicationsBtn, false);
    }
}

function renderApplicationsList(apps) {
    elements.myApplicationsList.innerHTML = "";

    if (apps.length === 0) {
        elements.myApplicationsList.innerHTML = `
            <div class="chat-intro-placeholder" style="padding: 40px 0;">
                <div class="placeholder-icon">📁</div>
                <h4>No Applications</h4>
                <p>You haven't applied for any part-time jobs yet.</p>
            </div>
        `;
        return;
    }

    apps.forEach(record => {
            const row = document.createElement("div");
            row.className = "application-row";
            
            const isAccepted = record.application.status === "accepted";
            const canRate = isAccepted && !record.application.employee_rated;
            
            let statusBadgeClass = "badge-pending";
            if (record.application.status === "accepted") statusBadgeClass = "badge-success";
            if (record.application.status === "rejected") statusBadgeClass = "badge-danger";
            
            row.innerHTML = `
                <div class="application-job-brief">
                    <h4>${record.job.title}</h4>
                    <div class="application-job-details">
                        <span><strong>Company:</strong> ${record.job.company_name}</span>
                        <span><strong>Payment:</strong> ₹${record.job.payment} / ${record.job.payment_type}</span>
                        <span><strong>Location:</strong> ${record.job.location}</span>
                    </div>
                </div>
                
                <div class="app-action-box">
                    <span class="badge ${statusBadgeClass}">${record.application.status}</span>
                    
                    <button class="btn btn-secondary chat-btn">Chat</button>
                    ${canRate ? `<button class="btn btn-primary rate-btn">Rate Employer</button>` : ""}
                    ${isAccepted && record.application.employee_rated ? `<span class="badge badge-success">Rated</span>` : ""}
                </div>
            `;
            
            // Event Listeners
            row.querySelector(".chat-btn").addEventListener("click", () => {
                switchSubview("chats-view");
                openChatSession(
                    record.job.id, 
                    record.job.employer_id, 
                    record.employer.name, 
                    record.job.title, 
                    record.employer.profile_picture
                );
            });
            
            if (canRate) {
                row.querySelector(".rate-btn").addEventListener("click", () => {
                    openRatingModal(record.job.id, record.job.employer_id, "employer", `Rate Employer: ${record.employer.name}`);
                });
            }
            
            elements.myApplicationsList.appendChild(row);
        });
}

// ================= EMPLOYER: DASHBOARD & REQUESTS =================
async function loadEmployerDashboard() {
    try {
        // Pragmatic single generous page: an employer's own post count realistically
        // stays well under this, and the stats/dropdown below want a full, accurate set.
        const { items: myJobs } = await apiFetch("/api/jobs/my-posts?limit=100");

        // Fill Repost selector dropdown
        elements.repostSelector.innerHTML = '<option value="">-- Choose previous job to Repost --</option>';
        myJobs.forEach(job => {
            const opt = document.createElement("option");
            opt.value = job.id;
            opt.textContent = `${job.title} (₹${job.payment} - ${job.location})`;
            elements.repostSelector.appendChild(opt);
        });
        
        // Stats
        elements.statsTotalPosted.textContent = myJobs.length;
        elements.statsActivePosted.textContent = myJobs.filter(j => j.status === "open").length;
        
        // Render posted jobs list
        elements.employerJobsList.innerHTML = "";
        
        if (myJobs.length === 0) {
            elements.employerJobsList.innerHTML = `
                <div class="chat-intro-placeholder" style="padding: 40px 0;">
                    <div class="placeholder-icon">💼</div>
                    <h4>No Job Listings</h4>
                    <p>Post your first part-time job details to start hiring.</p>
                </div>
            `;
            return;
        }
        
        for (const job of myJobs) {
            const row = document.createElement("div");
            row.className = "employer-job-row";
            row.innerHTML = `
                <div class="employer-job-row-header">
                    <div class="job-header-left">
                        <h4>${job.title}</h4>
                        <p>Posted on: ${new Date(job.created_at).toLocaleDateString()} | Category: ${job.category} | Payment: ₹${job.payment}/${job.payment_type}</p>
                    </div>
                    <div class="job-header-actions">
                        <button class="btn btn-secondary edit-repost-btn">Edit & Post Copy</button>
                    </div>
                </div>
                
                <div class="requests-list-container">
                    <h5>Applications Requests:</h5>
                    <div class="requests-feed" id="requests-feed-${job.id}">
                        <p class="no-chats-msg" style="padding: 10px;">Loading requests...</p>
                    </div>
                </div>
            `;
            
            // Edit & Repost button loads data directly into post form
            row.querySelector(".edit-repost-btn").addEventListener("click", () => {
                elements.jobTitleInput.value = job.title;
                elements.jobCategorySelect.value = job.category;
                elements.jobPaymentInput.value = job.payment;
                elements.jobPaymentTypeSelect.value = job.payment_type;
                elements.jobTypeWorkSelect.value = job.type_of_work;
                elements.jobContactInput.value = job.contact;
                elements.jobCompanyNameInput.value = job.company_name;
                elements.jobCompanyLocationInput.value = job.company_location;
                elements.jobAddressInput.value = job.address;
                elements.jobDescriptionInput.value = job.description;
                elements.jobRequirementsInput.value = job.requirements;
                
                switchSubview("post-job-view");
                showToast("Job Loaded", "Edit details and post.");
            });
            
            elements.employerJobsList.appendChild(row);
            
            // Load applications requests for this job
            loadJobApplications(job.id);
        }
    } catch (err) {
        showToast("Error Loading Dashboard", err.message);
    }
}

async function loadJobApplications(jobId, append = false) {
    const feed = document.getElementById(`requests-feed-${jobId}`);
    const cursor = append ? feed.dataset.nextCursor : null;
    if (append && !cursor) return;

    try {
        const params = ["limit=20"];
        if (cursor) params.push(`cursor=${encodeURIComponent(cursor)}`);
        const { items: reqs, next_cursor } = await apiFetch(`/api/applications/job-requests/${jobId}?${params.join("&")}`);

        const existingLoadMoreBtn = feed.querySelector(".load-more-requests-btn");
        if (existingLoadMoreBtn) existingLoadMoreBtn.remove();
        if (!append) feed.innerHTML = "";

        if (!append && reqs.length === 0) {
            feed.innerHTML = `<p class="no-chats-msg" style="padding: 10px 0; text-align:left;">No requests for this job yet.</p>`;
            feed.dataset.nextCursor = "";
            return;
        }

        reqs.forEach(record => {
            const card = document.createElement("div");
            card.className = "request-card";
            
            const isStudent = record.employee.is_student;
            const isPending = record.application.status === "pending";
            const isAccepted = record.application.status === "accepted";
            const canRate = isAccepted && !record.application.employer_rated;
            
            card.innerHTML = `
                <div class="request-applicant-info" style="cursor: pointer;" title="Click to view full applicant profile">
                    <img src="${record.employee.profile_picture || DEFAULT_AVATAR}" alt="Avatar">
                    <div class="applicant-details">
                        <h5>
                            ${record.employee.name} 
                            ${isStudent ? `<button class="student-badge-btn" data-img="${record.employee.student_id_card || ''}">Student ID</button>` : ""}
                        </h5>
                        <div class="applicant-subdetails">
                            <span>Age: ${record.employee.age}</span> | 
                            <span>Gender: ${record.employee.gender}</span> | 
                            <span>Edu: ${record.employee.education}</span>
                        </div>
                        <div class="applicant-rating mt-10">
                            ★ ${record.employee.rating_as_employee.toFixed(1)} 
                            <span style="color:var(--text-muted); font-weight:400; font-size:10px;">(${record.employee.ratings_count_employee})</span>
                        </div>
                    </div>
                </div>
                
                <div class="request-actions">
                    <button class="btn btn-secondary chat-btn">Chat</button>
                    ${isPending ? `
                        <button class="btn btn-secondary reject-btn" style="border-color: var(--accent-red); color: var(--accent-red);">Reject</button>
                        <button class="btn btn-primary accept-btn">Accept</button>
                    ` : `
                        <span class="badge ${isAccepted ? 'badge-success' : 'badge-danger'}">${record.application.status}</span>
                    `}
                    ${canRate ? `<button class="btn btn-primary rate-btn">Rate Employee</button>` : ""}
                    ${isAccepted && record.application.employer_rated ? `<span class="badge badge-success">Rated</span>` : ""}
                </div>
            `;
            
            card.querySelector(".request-applicant-info").addEventListener("click", (e) => {
                if (e.target.classList.contains("student-badge-btn")) return;
                openUserProfileModal(record.employee.id);
            });

            // Student ID inspect popup
            if (isStudent && record.employee.student_id_card) {
                card.querySelector(".student-badge-btn").addEventListener("click", () => {
                    elements.studentIdModalImage.src = record.employee.student_id_card;
                    elements.studentIdModal.classList.add("active");
                });
            }
            
            // Actions
            card.querySelector(".chat-btn").addEventListener("click", () => {
                switchSubview("chats-view");
                openChatSession(
                    jobId, 
                    record.employee.id, 
                    record.employee.name, 
                    "Application chat", 
                    record.employee.profile_picture
                );
            });
            
            if (isPending) {
                card.querySelector(".accept-btn").addEventListener("click", () => updateRequestStatus(record.application.id, "accepted", jobId));
                card.querySelector(".reject-btn").addEventListener("click", () => updateRequestStatus(record.application.id, "rejected", jobId));
            }
            
            if (canRate) {
                card.querySelector(".rate-btn").addEventListener("click", () => {
                    openRatingModal(jobId, record.employee.id, "employee", `Rate Employee: ${record.employee.name}`);
                });
            }
            
            feed.appendChild(card);
        });

        feed.dataset.nextCursor = next_cursor || "";
        if (next_cursor) {
            const moreBtn = document.createElement("button");
            moreBtn.className = "btn btn-secondary load-more-requests-btn";
            moreBtn.textContent = "Load More";
            moreBtn.style.marginTop = "10px";
            moreBtn.addEventListener("click", () => loadJobApplications(jobId, true));
            feed.appendChild(moreBtn);
        }
    } catch (err) {
        feed.innerHTML = `<p class="no-chats-msg" style="color: var(--accent-red);">Failed to load requests.</p>`;
    }
}

async function updateRequestStatus(appId, status, jobId) {
    try {
        await apiFetch(`/api/applications/${appId}/status`, {
            method: "PUT",
            body: JSON.stringify({ status })
        });
        showToast("Success", `Application status updated to ${status}`);
        loadJobApplications(jobId);
    } catch (err) {
        showToast("Failed to update status", err.message);
    }
}

// ================= CHAT LOGIC (POLLING) =================
async function loadActiveChats() {
    try {
        const chats = await apiFetch("/api/chats/active");
        activeChats = chats;
        
        elements.activeChatsList.innerHTML = "";
        if (chats.length === 0) {
            elements.activeChatsList.innerHTML = `<p class="no-chats-msg">No active conversations yet.</p>`;
            return;
        }
        
        chats.forEach(chat => {
            const item = document.createElement("div");
            item.className = `chat-item ${activeChatPartnerId === chat.partner_id && activeChatJobId === chat.job_id ? 'active' : ''}`;
            
            item.innerHTML = `
                <img src="${chat.partner_picture || DEFAULT_AVATAR}" alt="Avatar">
                <div class="chat-item-details">
                    <div class="chat-item-name">
                        <span>${chat.partner_name}</span>
                        <span class="chat-item-time">${new Date(chat.latest_timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                    </div>
                    <div class="chat-item-job">${chat.job_title}</div>
                    <div class="chat-item-preview">${chat.latest_message}</div>
                </div>
            `;
            
            item.addEventListener("click", () => {
                openChatSession(chat.job_id, chat.partner_id, chat.partner_name, chat.job_title, chat.partner_picture);
            });
            
            elements.activeChatsList.appendChild(item);
        });
    } catch (err) {
        console.error("Failed to load active chats", err);
    }
}

function openChatSession(jobId, partnerId, partnerName, jobTitle, partnerPic) {
    activeChatJobId = jobId;
    activeChatPartnerId = partnerId;
    
    // Header UI
    elements.chatPartnerAvatar.src = partnerPic || DEFAULT_AVATAR;
    elements.chatPartnerName.textContent = partnerName;
    elements.chatJobTitle.textContent = jobTitle;
    
    elements.chatWindowHeader.classList.remove("hidden");
    elements.chatInputBar.classList.remove("hidden");
    elements.chatMessagesFeed.innerHTML = "";
    
    // Set active item state in list
    const items = elements.activeChatsList.querySelectorAll(".chat-item");
    items.forEach(item => item.classList.remove("active"));
    
    // Start message polling (every 3 seconds)
    if (chatPollingTimer) clearInterval(chatPollingTimer);
    fetchMessages();
    chatPollingTimer = setInterval(fetchMessages, 3000);
}

async function fetchMessages() {
    if (!activeChatJobId || !activeChatPartnerId) return;
    
    try {
        const messages = await apiFetch(`/api/chats/messages?job_id=${activeChatJobId}&participant_id=${activeChatPartnerId}`);
        
        // Save scroll height to detect if user is near bottom
        const isNearBottom = elements.chatMessagesFeed.scrollHeight - elements.chatMessagesFeed.clientHeight - elements.chatMessagesFeed.scrollTop < 100;
        
        elements.chatMessagesFeed.innerHTML = "";
        
        if (messages.length === 0) {
            elements.chatMessagesFeed.innerHTML = `
                <div class="chat-intro-placeholder">
                    <div class="placeholder-icon">💬</div>
                    <h4>Conversation Started</h4>
                    <p>Send a message to say hello!</p>
                </div>
            `;
            return;
        }
        
        messages.forEach(msg => {
            const bubble = document.createElement("div");
            const isOutgoing = msg.sender_id === currentUser.id;
            bubble.className = `chat-message-bubble ${isOutgoing ? 'outgoing' : 'incoming'}`;
            
            const timeStr = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            
            let imgHtml = "";
            if (msg.image) {
                imgHtml = `<img src="${msg.image}" class="chat-img-attachment" onclick="window.open('${msg.image}', '_blank')">`;
            }
            
            bubble.innerHTML = `
                ${imgHtml}
                <div>${msg.content}</div>
                <span class="message-timestamp">${timeStr}</span>
            `;
            elements.chatMessagesFeed.appendChild(bubble);
        });
        
        // Auto scroll
        if (isNearBottom || elements.chatMessagesFeed.querySelector(".chat-intro-placeholder")) {
            elements.chatMessagesFeed.scrollTop = elements.chatMessagesFeed.scrollHeight;
        }
    } catch (err) {
        console.error("Error polling messages", err);
    }
}

async function sendChatMessage() {
    const content = elements.chatMessageInput.value.trim();
    const image = currentChatAttachedImageBase64;
    if ((!content && !image) || !activeChatJobId || !activeChatPartnerId) return;
    
    try {
        await apiFetch("/api/chats/send", {
            method: "POST",
            body: JSON.stringify({
                job_id: activeChatJobId,
                receiver_id: activeChatPartnerId,
                content: content || (image ? "[Photo Attached]" : ""),
                image: image
            })
        });
        
        elements.chatMessageInput.value = "";
        currentChatAttachedImageBase64 = null;
        if (elements.chatImagePreviewBadge) elements.chatImagePreviewBadge.classList.add("hidden");
        if (elements.chatImageFile) elements.chatImageFile.value = "";

        fetchMessages();
        loadActiveChats(); // refresh sidebar list
    } catch (err) {
        showToast("Failed to send message", err.message);
    }
}

// ================= RATING MODAL TRIGGER =================
function openRatingModal(jobId, targetUserId, role, title) {
    elements.ratingJobId.value = jobId;
    elements.ratingTargetUserId.value = targetUserId;
    elements.ratingTargetRole.value = role;
    elements.ratingModalTitle.textContent = title;
    elements.ratingReviewText.value = "";
    
    // reset stars to 5
    selectedRatingStars = 5;
    elements.starSelects.forEach(s => s.classList.add("active"));
    
    elements.ratingModal.classList.add("active");
}
