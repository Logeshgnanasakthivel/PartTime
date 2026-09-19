import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useUI } from "../../context/UIContext";
import { useToast } from "../../context/ToastContext";
import { DEFAULT_AVATAR } from "../../utils/avatar";

export default function UserProfileModal() {
  const { apiFetch } = useAuth();
  const { viewedUserId, closeUserProfileModal } = useUI();
  const showToast = useToast();
  const [user, setUser] = useState(null);

  useEffect(() => {
    if (!viewedUserId) {
      setUser(null);
      return;
    }
    let cancelled = false;
    apiFetch(`/api/profile/user/${viewedUserId}`)
      .then((u) => {
        if (!cancelled) setUser(u);
      })
      .catch((err) => {
        if (!cancelled) {
          showToast("Profile Unavailable", err.message || "Failed to load user profile");
          closeUserProfileModal();
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewedUserId]);

  const open = !!viewedUserId && !!user;
  const rating = user ? (user.role === "employer" ? user.rating_as_employer || 5.0 : user.rating_as_employee || 5.0) : 5.0;

  return (
    <div id="user-profile-modal" className={`modal${open ? " active" : ""}`}>
      <div className="modal-content" style={{ maxWidth: "460px", width: "92%" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px" }}>
          <h3 style={{ margin: 0, fontSize: "18px", fontWeight: 700 }}>User Profile</h3>
          <button
            id="close-user-profile-modal"
            className="btn btn-text"
            style={{ fontSize: "18px", padding: "4px 8px", color: "var(--text-secondary)" }}
            onClick={closeUserProfileModal}
          >
            ✕
          </button>
        </div>
        {user && (
          <div className="profile-card-details" style={{ textAlign: "center" }}>
            <img
              id="view-profile-avatar"
              src={user.profile_picture || DEFAULT_AVATAR}
              alt="Avatar"
              style={{
                width: "76px",
                height: "76px",
                borderRadius: "50%",
                objectFit: "cover",
                border: "3px solid var(--theme-primary)",
                marginBottom: "10px",
              }}
            />
            <h4 id="view-profile-name" style={{ fontSize: "20px", fontWeight: 700, marginBottom: "4px" }}>
              {user.name || "N/A"}
            </h4>
            <div
              id="view-profile-badge"
              className={`badge ${user.role === "employer" ? "badge-hire" : "badge-seek"}`}
              style={{ display: "inline-block", marginBottom: "15px" }}
            >
              {user.role === "both" ? "Employer / Employee" : user.role === "employer" ? "Employer" : "Employee"}
            </div>

            <div
              style={{
                textAlign: "left",
                background: "rgba(255,255,255,0.03)",
                border: "1px solid var(--border-color)",
                borderRadius: "14px",
                padding: "16px",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
                fontSize: "14px",
              }}
            >
              <div>
                <span style={{ color: "var(--text-secondary)", width: "140px", display: "inline-block" }}>Age:</span>{" "}
                <strong id="view-profile-age">{user.age ? `${user.age} yrs` : "Not specified"}</strong>
              </div>
              <div>
                <span style={{ color: "var(--text-secondary)", width: "140px", display: "inline-block" }}>Gender:</span>{" "}
                <strong id="view-profile-gender">{user.gender || "Not specified"}</strong>
              </div>
              <div>
                <span style={{ color: "var(--text-secondary)", width: "140px", display: "inline-block" }}>
                  Qualification:
                </span>{" "}
                <strong id="view-profile-education">{user.education || "Not specified"}</strong>
              </div>
              <div>
                <span style={{ color: "var(--text-secondary)", width: "140px", display: "inline-block" }}>
                  School/College:
                </span>{" "}
                <strong id="view-profile-college">{user.is_student ? user.college_name || "Student" : "N/A"}</strong>
              </div>
              <div>
                <span style={{ color: "var(--text-secondary)", width: "140px", display: "inline-block" }}>
                  Address:
                </span>{" "}
                <strong id="view-profile-address">{user.address || "Not specified"}</strong>
              </div>
              <div>
                <span style={{ color: "var(--text-secondary)", width: "140px", display: "inline-block" }}>
                  Contact Phone:
                </span>{" "}
                <strong id="view-profile-phone">{user.phone || "Not specified"}</strong>
              </div>
              <div>
                <span style={{ color: "var(--text-secondary)", width: "140px", display: "inline-block" }}>Email:</span>{" "}
                <strong id="view-profile-email">{user.email || "Not specified"}</strong>
              </div>
              <div>
                <span style={{ color: "var(--text-secondary)", width: "140px", display: "inline-block" }}>
                  User Rating:
                </span>{" "}
                <strong id="view-profile-rating" style={{ color: "var(--accent-yellow)" }}>
                  ★ {parseFloat(rating).toFixed(1)}
                </strong>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
