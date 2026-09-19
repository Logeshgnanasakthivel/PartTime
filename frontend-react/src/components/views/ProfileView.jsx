import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useRole } from "../../context/RoleContext";
import { useUI } from "../../context/UIContext";
import { useToast } from "../../context/ToastContext";
import { resizeAndCompressImage } from "../../utils/image";
import { DEFAULT_AVATAR } from "../../utils/avatar";
import { computeProfileComplete } from "../../utils/profile";

export default function ProfileView() {
  const { currentUser, updateCurrentUser, apiFetch, isProfileComplete, logout } = useAuth();
  const { currentRole } = useRole();
  const { setActiveView } = useUI();
  const showToast = useToast();

  const [showDeletePanel, setShowDeletePanel] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);

  const [name, setName] = useState(currentUser.name || "");
  const [age, setAge] = useState(currentUser.age || "");
  const [gender, setGender] = useState(currentUser.gender || "Male");
  const [education, setEducation] = useState(currentUser.education || "");
  const [address, setAddress] = useState(currentUser.address || "");
  const [isStudent, setIsStudent] = useState(!!currentUser.is_student);
  const [college, setCollege] = useState(currentUser.college_name || "");
  const [idCardPreview, setIdCardPreview] = useState(currentUser.student_id_card || "");
  const [profilePic, setProfilePic] = useState(currentUser.profile_picture || DEFAULT_AVATAR);

  // Name/age lock once saved (fraud prevention); phone/email are always locked (verified via
  // OTP/login). Address, qualification, gender, college, student status and images stay editable.
  const nameLocked = !!(currentUser.name && currentUser.name.trim().length > 0);
  const ageLocked = !!(currentUser.age && parseInt(currentUser.age) > 0);

  const onPicChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      setProfilePic(await resizeAndCompressImage(file, 150, 150, 0.7));
    } catch {
      showToast("Upload Failed", "Could not process that image.");
    }
  };

  const onIdCardChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      setIdCardPreview(await resizeAndCompressImage(file, 600, 600, 0.7));
    } catch {
      showToast("Upload Failed", "Could not process that image.");
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const payload = {
      phone: currentUser.phone,
      address: address.trim(),
      education: education.trim(),
      age: parseInt(age),
      gender,
      college_name: college.trim(),
      is_student: isStudent,
      student_id_card: idCardPreview.startsWith("data:") ? idCardPreview : null,
      profile_picture: profilePic,
    };
    try {
      const updated = await apiFetch("/api/profile/update", { method: "PUT", body: JSON.stringify(payload) });
      updateCurrentUser(updated);
      showToast("Profile Updated", "Your profile details have been saved.");
      // Check the just-saved response directly rather than the context's isProfileComplete(),
      // whose closure still sees the pre-save currentUser until the next render.
      if (computeProfileComplete(updated)) {
        showToast("Features Unlocked", "Profile complete! You can now apply for jobs and switch roles.", 6000);
        // force: true - we just confirmed `updated` is complete ourselves; setActiveView's own
        // gate reads AuthContext's currentUser, which can still lag one render behind the
        // updateCurrentUser() call above.
        setActiveView(currentRole === "employee" ? "employee-home" : "employer-dashboard", { force: true });
      }
    } catch (err) {
      showToast("Update Failed", err.message);
    }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      await apiFetch("/api/profile/me", {
        method: "DELETE",
        body: JSON.stringify({ password: deletePassword || null }),
      });
      showToast("Account Deleted", "Your account and all associated data have been permanently deleted.");
      logout();
    } catch (err) {
      showToast("Delete Failed", err.message);
      setDeleting(false);
    }
  };

  const warningVisible = !isProfileComplete();

  return (
    <div id="profile-view" className="subview active">
      <div className="card form-card">
        <h3>Edit Profile Details</h3>
        {warningVisible && (
          <div
            id="profile-warning-banner"
            className="alert-banner"
            style={{
              marginBottom: "20px",
              padding: "15px",
              borderRadius: "8px",
              backgroundColor: "rgba(234, 67, 53, 0.1)",
              border: "1px solid var(--accent-red)",
              color: "var(--accent-red)",
              fontSize: "14px",
              lineHeight: 1.5,
            }}
          >
            ⚠️ <strong>Profile Incomplete:</strong> Please complete your profile details (Age, Highest
            Qualification, and Address) to unlock job applications and posting features.
          </div>
        )}
        <form id="profile-edit-form" onSubmit={submit}>
          <div className="profile-avatar-setup">
            <img id="profile-preview-pic" src={profilePic} alt="Profile Pic" />
            <div className="avatar-info">
              <label>Profile Picture</label>
              <input type="file" id="profile-pic-file" accept="image/*" style={{ display: "none" }} onChange={onPicChange} />
              <button
                type="button"
                className="btn btn-secondary"
                style={{ marginTop: "5px" }}
                onClick={() => document.getElementById("profile-pic-file").click()}
              >
                Choose Photo...
              </button>
              <p className="help-text">Upload a picture from your device.</p>
            </div>
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="profile-name">Full Name *</label>
              <input
                type="text"
                id="profile-name"
                required
                value={name}
                disabled={nameLocked}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="profile-email">Email Address</label>
              <input type="email" id="profile-email" disabled value={currentUser.email} readOnly />
            </div>
            <div className="form-group">
              <label htmlFor="profile-phone">Mobile Number</label>
              <div className="verified-phone-box">
                <input type="text" id="profile-phone" disabled value={currentUser.phone} readOnly />
                <span className="badge badge-success">Verified</span>
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="profile-age">Age *</label>
              <input
                type="number"
                id="profile-age"
                min="16"
                max="90"
                required
                value={age}
                disabled={ageLocked}
                onChange={(e) => setAge(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="profile-gender">Gender</label>
              <select id="profile-gender" value={gender} onChange={(e) => setGender(e.target.value)}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="profile-education">Highest Qualification *</label>
              <input
                type="text"
                id="profile-education"
                placeholder="e.g. Higher Secondary, Bachelor Student"
                required
                value={education}
                onChange={(e) => setEducation(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="profile-address">Address *</label>
            <textarea
              id="profile-address"
              rows="2"
              placeholder="Enter your full address..."
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            ></textarea>
          </div>

          <div className="student-panel">
            <div className="checkbox-group">
              <input
                type="checkbox"
                id="profile-is-student"
                checked={isStudent}
                onChange={(e) => setIsStudent(e.target.checked)}
              />
              <label htmlFor="profile-is-student">I am a Student (Unlocks additional trust badges)</label>
            </div>

            <div id="student-inputs" className={`form-grid mt-10${isStudent ? "" : " hidden"}`}>
              <div className="form-group">
                <label htmlFor="profile-college">College/School Name</label>
                <input
                  type="text"
                  id="profile-college"
                  placeholder="e.g. Loyola College"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="profile-id-card">Simulated ID Card Upload</label>
                <input type="file" id="profile-id-card" accept="image/*" onChange={onIdCardChange} />
                <p className="help-text">Upload any image to simulate your student ID card.</p>
              </div>
              {idCardPreview && (
                <div className="student-id-preview" id="student-id-preview-box">
                  <span>Student ID Card Preview:</span>
                  <img id="profile-id-card-preview" src={idCardPreview} alt="ID Card Preview" />
                </div>
              )}
            </div>
          </div>

          <div className="form-actions mt-20">
            <button type="submit" className="btn btn-primary">
              Save Profile Settings
            </button>
          </div>
        </form>

        <div className="danger-zone">
          <h4>Delete Account</h4>
          <p>
            Permanently deletes your account, profile, posted jobs, applications, chats and ratings.
            This cannot be undone.
          </p>
          {!showDeletePanel ? (
            <button type="button" className="btn btn-danger" onClick={() => setShowDeletePanel(true)}>
              Delete My Account
            </button>
          ) : (
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="delete-confirm-text">Type DELETE to confirm</label>
                <input
                  type="text"
                  id="delete-confirm-text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                />
              </div>
              <div className="form-group">
                <label htmlFor="delete-password">Password (leave blank if you sign in with Google)</label>
                <input
                  type="password"
                  id="delete-password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                />
              </div>
              <div className="form-actions" style={{ gridColumn: "1 / -1" }}>
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={deleteConfirmText !== "DELETE" || deleting}
                  onClick={deleteAccount}
                >
                  {deleting ? "Deleting..." : "Permanently Delete Account"}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={deleting}
                  onClick={() => {
                    setShowDeletePanel(false);
                    setDeleteConfirmText("");
                    setDeletePassword("");
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
