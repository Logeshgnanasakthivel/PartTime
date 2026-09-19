import { useRole } from "../../context/RoleContext";
import { useUI } from "../../context/UIContext";

const VIEW_TITLES = {
  "employee-home": "Explore Jobs",
  "my-applications": "My Applications",
  "employer-dashboard": "Posted Jobs",
  "post-job-view": "Post New Job",
  "chats-view": "Chats",
  "profile-view": "Profile Settings",
};

export default function Header({ onOpenMenu }) {
  const { currentRole } = useRole();
  const { activeView } = useUI();

  return (
    <header className="main-header">
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <button
          id="mobile-menu-toggle"
          className="mobile-menu-btn"
          style={{
            background: "none",
            border: "none",
            color: "var(--text-primary)",
            cursor: "pointer",
            display: "none",
            alignItems: "center",
            justifyContent: "center",
            padding: "4px",
          }}
          onClick={onOpenMenu}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            style={{ width: "24px", height: "24px" }}
          >
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </button>
        <div className="header-brand">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
            <path d="M12 11v6"></path>
            <path d="M9 14h6"></path>
          </svg>
          <span>FlexiWork</span>
        </div>
        <h2 id="view-title">{VIEW_TITLES[activeView] || ""}</h2>
      </div>
      <div className="header-actions">
        <span id="role-badge" className={`badge ${currentRole === "employee" ? "badge-seek" : "badge-hire"}`}>
          {currentRole === "employee" ? "Employee Mode" : "Hiring Mode"}
        </span>
      </div>
    </header>
  );
}
