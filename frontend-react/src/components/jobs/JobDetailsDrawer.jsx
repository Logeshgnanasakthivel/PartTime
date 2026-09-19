import { useAuth } from "../../context/AuthContext";
import { useUI } from "../../context/UIContext";
import { useToast } from "../../context/ToastContext";
import { DEFAULT_AVATAR } from "../../utils/avatar";

export default function JobDetailsDrawer() {
  const { apiFetch, currentUser } = useAuth();
  const { drawerJob, closeDrawer, setActiveView, openChatSession } = useUI();
  const showToast = useToast();

  const job = drawerJob;
  const isOwner = !!(job && currentUser && job.employer_id === currentUser.id);

  const apply = async () => {
    if (!job) return;
    try {
      const res = await apiFetch("/api/applications/apply", {
        method: "POST",
        body: JSON.stringify({ job_id: job.id }),
      });
      showToast("Applied Successfully", res.message);
      closeDrawer();
      setActiveView("my-applications");
    } catch (err) {
      showToast("Apply Failed", err.message);
    }
  };

  const chat = () => {
    if (!job) return;
    closeDrawer();
    openChatSession(job.id, job.employer_id, job.employer_name, job.title, job.employer_picture);
  };

  return (
    <div id="job-details-drawer" className={`drawer${job ? " active" : ""}`}>
      <div className="drawer-overlay" onClick={closeDrawer}></div>
      <div className="drawer-content">
        <div className="drawer-header">
          <h3 id="drawer-job-title">{job ? job.title : "Job Details"}</h3>
          <button className="close-drawer-btn" onClick={closeDrawer}>
            ×
          </button>
        </div>
        {job && (
          <>
            <div className="drawer-body">
              <div className="drawer-job-meta">
                <div className="drawer-payment-card">
                  <span className="pay-amount" id="drawer-payment-val">
                    ₹{job.payment}
                  </span>
                  <span className="pay-type" id="drawer-payment-type-val">
                    per {job.payment_type}
                  </span>
                </div>
                <div className="drawer-badges">
                  <span className="badge" id="drawer-work-type-badge">
                    {job.type_of_work}
                  </span>
                  <span className="badge" id="drawer-category-badge">
                    {job.category}
                  </span>
                </div>
              </div>

              <div className="drawer-section">
                <h4>Job Description</h4>
                <p id="drawer-job-desc">{job.description}</p>
              </div>

              <div className="drawer-section">
                <h4>Requirements</h4>
                <p id="drawer-job-reqs">{job.requirements || "None specified"}</p>
              </div>

              <div className="drawer-section">
                <h4>Employer &amp; Company Details</h4>
                <div className="employer-card">
                  <img id="drawer-employer-img" src={job.employer_picture || DEFAULT_AVATAR} alt="Employer" />
                  <div className="employer-card-info">
                    <div id="drawer-company-name" className="company-title">
                      {job.company_name}
                    </div>
                    <div className="employer-name">
                      Posted by: <span id="drawer-employer-name">{job.employer_name}</span>
                    </div>
                    <div className="rating-display">
                      <span className="star">★</span>
                      <span id="drawer-employer-rating">{job.employer_rating.toFixed(1)}</span>
                      <span className="rating-count" id="drawer-employer-ratings-count">
                        ({job.employer_ratings_count} reviews)
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="drawer-section">
                <h4>Location &amp; Contact</h4>
                <div className="location-details">
                  <p>
                    <strong>Area/City:</strong> <span id="drawer-job-location">{job.location}</span>
                  </p>
                  <p>
                    <strong>Company Address:</strong>{" "}
                    <span id="drawer-company-location">{job.company_location}</span>
                  </p>
                  <p>
                    <strong>Work Address:</strong> <span id="drawer-job-address">{job.address}</span>
                  </p>
                  <p>
                    <strong>Contact:</strong> <span id="drawer-job-contact">{job.contact}</span>
                  </p>
                </div>
              </div>
            </div>
            <div className="drawer-footer">
              <button id="drawer-chat-btn" className="btn btn-secondary" onClick={chat}>
                Chat with Employer
              </button>
              <button id="drawer-apply-btn" className="btn btn-primary" disabled={isOwner} onClick={apply}>
                {isOwner ? "Your Posting" : "Apply Now"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
