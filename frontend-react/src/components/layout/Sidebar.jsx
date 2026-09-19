import { useAuth } from "../../context/AuthContext";
import { useRole } from "../../context/RoleContext";
import { useUI } from "../../context/UIContext";
import { useToast } from "../../context/ToastContext";
import { DEFAULT_AVATAR } from "../../utils/avatar";

export default function Sidebar({ mobileOpen, onClose }) {
  const { currentUser, updateCurrentUser, apiFetch, logout, isProfileComplete } = useAuth();
  const { currentRole, setCurrentRole } = useRole();
  const { activeView, setActiveView } = useUI();
  const showToast = useToast();

  const roleRating = currentRole === "employee" ? currentUser.rating_as_employee : currentUser.rating_as_employer;

  const handleNav = (target) => {
    setActiveView(target);
    onClose();
  };

  const toggleRole = async () => {
    if (!isProfileComplete()) {
      showToast("Profile Incomplete", "Please complete your profile details before switching roles.", 6000);
      return;
    }
    if (currentRole === "employee") {
      try {
        await apiFetch("/api/profile/start-hiring", { method: "POST" });
        updateCurrentUser({ ...currentUser, role: "both" });
        setCurrentRole("employer");
        setActiveView("employer-dashboard");
        showToast("Employer Mode Enabled", "You can now post jobs and view applicant details.");
      } catch (err) {
        showToast("Hiring Activation Error", err.message);
      }
    } else {
      setCurrentRole("employee");
      setActiveView("employee-home");
      showToast("Employee Mode Activated", "Browse and apply to nearby part-time jobs.");
    }
  };

  return (
    <>
      <div
        id="sidebar-backdrop"
        className={`sidebar-backdrop${mobileOpen ? " active" : ""}`}
        onClick={onClose}
      ></div>
      <aside className={`sidebar${mobileOpen ? " active" : ""}`}>
        <div className="sidebar-brand">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
            <path d="M12 11v6"></path>
            <path d="M9 14h6"></path>
          </svg>
          <span>FlexiWork</span>
        </div>

        <div className="user-brief">
          <img id="sidebar-user-avatar" src={currentUser.profile_picture || DEFAULT_AVATAR} alt="Profile Pic" />
          <div className="user-brief-info">
            <div id="sidebar-user-name" className="user-brief-name">
              {currentUser.name}
            </div>
            <div className="user-brief-rating">
              <span className="star">★</span>
              <span id="sidebar-user-rating">{(roleRating ?? 5).toFixed(1)}</span>
            </div>
          </div>
        </div>

        <div
          className="sidebar-role-toggle-wrapper"
          style={{ padding: "12px 16px", borderBottom: "1px solid var(--border-color)" }}
        >
          <div className="role-toggle-container">
            <div className="role-toggle-label">Start Hiring?</div>
            <button
              id="role-toggle-btn"
              className={`toggle-btn${currentRole === "employer" ? " active" : ""}`}
              onClick={toggleRole}
            >
              <span className="toggle-slider"></span>
            </button>
          </div>
        </div>

        <nav className="sidebar-menu">
          <div className={`menu-group${currentRole !== "employee" ? " hidden" : ""}`} id="seek-menu-group">
            <a
              href="#"
              className={`menu-item${activeView === "employee-home" ? " active" : ""}`}
              onClick={(e) => {
                e.preventDefault();
                handleNav("employee-home");
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="7" height="7"></rect>
                <rect x="14" y="3" width="7" height="7"></rect>
                <rect x="14" y="14" width="7" height="7"></rect>
                <rect x="3" y="14" width="7" height="7"></rect>
              </svg>
              Explore Jobs
            </a>
            <a
              href="#"
              className={`menu-item${activeView === "my-applications" ? " active" : ""}`}
              onClick={(e) => {
                e.preventDefault();
                handleNav("my-applications");
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                <polyline points="22 4 12 14.01 9 11.01"></polyline>
              </svg>
              My Applications
            </a>
          </div>

          <div className={`menu-group${currentRole !== "employer" ? " hidden" : ""}`} id="hire-menu-group">
            <a
              href="#"
              className={`menu-item${activeView === "employer-dashboard" ? " active" : ""}`}
              onClick={(e) => {
                e.preventDefault();
                handleNav("employer-dashboard");
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
              </svg>
              Posted Jobs
            </a>
            <a
              href="#"
              className={`menu-item${activeView === "post-job-view" ? " active" : ""}`}
              onClick={(e) => {
                e.preventDefault();
                handleNav("post-job-view");
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
              Post New Job
            </a>
          </div>

          <div className="menu-group">
            <a
              href="#"
              className={`menu-item${activeView === "chats-view" ? " active" : ""}`}
              onClick={(e) => {
                e.preventDefault();
                handleNav("chats-view");
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
              </svg>
              Chats
            </a>
            <a
              href="#"
              className={`menu-item${activeView === "profile-view" ? " active" : ""}`}
              onClick={(e) => {
                e.preventDefault();
                handleNav("profile-view");
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                <circle cx="12" cy="7" r="4"></circle>
              </svg>
              Profile Settings
            </a>
            <a
              href="#"
              className="menu-item text-danger"
              style={{ color: "#ea4335" }}
              onClick={(e) => {
                e.preventDefault();
                logout();
                showToast("Signed Out", "You have been successfully signed out.");
              }}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ stroke: "#ea4335" }}
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                <polyline points="16 17 21 12 16 7"></polyline>
                <line x1="21" y1="12" x2="9" y2="12"></line>
              </svg>
              Sign Out
            </a>
          </div>
        </nav>
      </aside>
    </>
  );
}
