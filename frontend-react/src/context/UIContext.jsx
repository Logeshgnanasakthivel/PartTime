import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthContext";
import { useToast } from "./ToastContext";

const UIContext = createContext(null);

// Marks a history entry as ours, so a popstate caused by something else (or by backing out
// past the very first screen the user landed on) doesn't get misread as in-app navigation.
const NAV_MARKER = "__fw_nav__";

// Central place for cross-view UI state: which subview is active, the job drawer, the rating /
// student-ID / user-profile modals, an open chat session, and a prefill payload for the post-job
// form (used by both "repost" and "edit & post copy"). Any component can reach any of these
// without prop drilling - this is the React replacement for the old global functions
// (switchSubview, openDrawer, openRatingModal, openChatSession, ...) in the vanilla app.
//
// It also wires the browser (and, on an installed PWA, the Android hardware) back/forward
// buttons into that same state via the History API: opening a view or a modal pushes a history
// entry, closing one goes through history.back() instead of clearing state directly, and a
// single popstate listener restores whatever entry the user lands on. Without this, every
// screen and modal lived only in React state with no matching browser history entry, so the
// first press of "back" from anywhere in the app just left the site entirely - closing the tab
// on a PWA, or landing wherever the visitor was before, neither of which is what "go back one
// step" should mean once you're a few clicks deep browsing jobs.
export function UIProvider({ children }) {
  const { isProfileComplete } = useAuth();
  const showToast = useToast();

  const [activeView, setActiveViewRaw] = useState("employee-home");
  const [drawerJob, setDrawerJob] = useState(null);
  const [ratingModal, setRatingModal] = useState(null);
  const [studentIdImage, setStudentIdImage] = useState(null);
  const [viewedUserId, setViewedUserId] = useState(null);
  const [chatSession, setChatSession] = useState(null);
  const [postJobPrefill, setPostJobPrefill] = useState(null);
  const [refreshSignal, setRefreshSignal] = useState(0);

  // Mirrors the same five pieces of state a history entry can carry, read inside the popstate
  // handler without needing to depend on (and re-subscribe for) every one of them.
  const stateRef = useRef({ activeView, drawerJob, ratingModal, studentIdImage, viewedUserId });
  stateRef.current = { activeView, drawerJob, ratingModal, studentIdImage, viewedUserId };

  // True while we're applying a state that popstate just handed us, so that re-running the
  // same setters doesn't also push a *new* history entry for what is actually a back/forward
  // navigation the browser already recorded.
  const applyingHistoryRef = useRef(false);
  // False until the first real screen (post-login) establishes the "home" entry that backing
  // out of the app should ultimately land on; see markNavBase().
  const baseEstablishedRef = useRef(false);

  const snapshot = useCallback((overrides) => ({
    marker: NAV_MARKER,
    view: stateRef.current.activeView,
    drawerJob: stateRef.current.drawerJob,
    ratingModal: stateRef.current.ratingModal,
    studentIdImage: stateRef.current.studentIdImage,
    viewedUserId: stateRef.current.viewedUserId,
    ...overrides,
  }), []);

  const pushNav = useCallback(
    (overrides) => {
      if (applyingHistoryRef.current) return;
      const state = snapshot(overrides);
      if (!baseEstablishedRef.current) {
        baseEstablishedRef.current = true;
        window.history.replaceState(state, "", window.location.href);
      } else {
        window.history.pushState(state, "", window.location.href);
      }
    },
    [snapshot]
  );

  // Called once, right as the main app is entered (login / OTP verify / session restore), so
  // that screen becomes the "floor" - the point where pressing back actually leaves the app,
  // exactly like a native app's home screen. Without this, re-entering the app after a logout
  // would keep pushing onto the previous session's leftover history stack instead of starting
  // a fresh one.
  const markNavBase = useCallback(() => {
    baseEstablishedRef.current = false;
  }, []);

  useEffect(() => {
    const onPopState = (event) => {
      const state = event.state;
      if (!state || state.marker !== NAV_MARKER) {
        // Backed out past anything we pushed - let the browser do whatever it would normally
        // do (leave the page); there's nothing left of ours to restore.
        return;
      }
      applyingHistoryRef.current = true;
      setActiveViewRaw(state.view || "employee-home");
      setDrawerJob(state.drawerJob || null);
      setRatingModal(state.ratingModal || null);
      setStudentIdImage(state.studentIdImage || null);
      setViewedUserId(state.viewedUserId || null);
      // Let the state updates above flush before allowing pushes again.
      queueMicrotask(() => {
        applyingHistoryRef.current = false;
      });
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const setActiveView = useCallback(
    // `force` skips the completeness gate below - needed by callers (e.g. ProfileView right after
    // a successful save) that already know the *fresh* server response is complete, since
    // isProfileComplete() here reads AuthContext's currentUser and can still be one render behind
    // a just-applied updateCurrentUser() when both are called synchronously in the same handler.
    (target, { force = false } = {}) => {
      if (!force && !isProfileComplete() && target !== "profile-view") {
        showToast("Profile Incomplete", "Please complete your profile details to unlock this section.", 6000);
        target = "profile-view";
      }
      setActiveViewRaw(target);
      pushNav({ view: target, drawerJob: null, ratingModal: null, studentIdImage: null, viewedUserId: null });
    },
    [isProfileComplete, showToast, pushNav]
  );

  const openDrawer = useCallback(
    (job) => {
      setDrawerJob(job);
      pushNav({ drawerJob: job });
    },
    [pushNav]
  );
  const closeDrawer = useCallback(() => {
    if (stateRef.current.drawerJob) window.history.back();
  }, []);

  const openRatingModal = useCallback(
    (jobId, targetUserId, role, title) => {
      const data = { jobId, targetUserId, role, title };
      setRatingModal(data);
      pushNav({ ratingModal: data });
    },
    [pushNav]
  );
  const closeRatingModal = useCallback(() => {
    if (stateRef.current.ratingModal) window.history.back();
  }, []);

  const openStudentIdModal = useCallback(
    (image) => {
      setStudentIdImage(image);
      pushNav({ studentIdImage: image });
    },
    [pushNav]
  );
  const closeStudentIdModal = useCallback(() => {
    if (stateRef.current.studentIdImage) window.history.back();
  }, []);

  const openUserProfileModal = useCallback(
    (userId) => {
      setViewedUserId(userId);
      pushNav({ viewedUserId: userId });
    },
    [pushNav]
  );
  const closeUserProfileModal = useCallback(() => {
    if (stateRef.current.viewedUserId) window.history.back();
  }, []);

  const openChatSession = useCallback(
    (jobId, partnerId, partnerName, jobTitle, partnerPic) => {
      setActiveView("chats-view");
      setChatSession({ jobId, partnerId, partnerName, jobTitle, partnerPic, nonce: Date.now() });
    },
    [setActiveView]
  );

  const triggerRefresh = useCallback(() => setRefreshSignal((n) => n + 1), []);

  const value = {
    activeView,
    setActiveView,
    markNavBase,
    drawerJob,
    openDrawer,
    closeDrawer,
    ratingModal,
    openRatingModal,
    closeRatingModal,
    studentIdImage,
    openStudentIdModal,
    closeStudentIdModal,
    viewedUserId,
    openUserProfileModal,
    closeUserProfileModal,
    chatSession,
    openChatSession,
    postJobPrefill,
    setPostJobPrefill,
    refreshSignal,
    triggerRefresh,
  };

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export function useUI() {
  return useContext(UIContext);
}
