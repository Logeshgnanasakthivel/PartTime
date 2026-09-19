import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useUI } from "../../context/UIContext";
import { useToast } from "../../context/ToastContext";
import JobApplicantsFeed from "../applications/JobApplicantsFeed";

export default function EmployerDashboard() {
  const { apiFetch } = useAuth();
  const { setActiveView, setPostJobPrefill } = useUI();
  const showToast = useToast();

  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [repostSelection, setRepostSelection] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { items } = await apiFetch("/api/jobs/my-posts?limit=100");
      setJobs(items);
    } catch (err) {
      showToast("Error Loading Dashboard", err.message);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const editRepost = (job) => {
    setPostJobPrefill(job);
    setActiveView("post-job-view");
    showToast("Job Loaded", "Edit details and post.");
  };

  const doRepost = () => {
    if (!repostSelection) {
      showToast("Select a Job", "Please select a previous job listing to repost.");
      return;
    }
    const job = jobs.find((j) => j.id === repostSelection);
    if (job) {
      setPostJobPrefill(job);
      setActiveView("post-job-view");
      showToast("Job Loaded", "Review details and click Post Job to submit.");
    }
  };

  const totalPosted = jobs.length;
  const activePosted = jobs.filter((j) => j.status === "open").length;

  return (
    <div id="employer-dashboard" className="subview active">
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-num" id="stats-total-posted">
            {totalPosted}
          </div>
          <div className="stat-label">Total Jobs Posted</div>
        </div>
        <div className="stat-card">
          <div className="stat-num" id="stats-active-posted">
            {activePosted}
          </div>
          <div className="stat-label">Active Job Listings</div>
        </div>
      </div>

      <div className="repost-bar-container">
        <label htmlFor="repost-selector">Quick Repost Job:</label>
        <select
          id="repost-selector"
          className="form-select"
          value={repostSelection}
          onChange={(e) => setRepostSelection(e.target.value)}
        >
          <option value="">-- Choose previous job to Repost --</option>
          {jobs.map((job) => (
            <option key={job.id} value={job.id}>
              {job.title} (₹{job.payment} - {job.location})
            </option>
          ))}
        </select>
        <button id="repost-btn" className="btn btn-secondary" onClick={doRepost}>
          Repost Selected
        </button>
      </div>

      <section className="employer-jobs-section">
        <h3>Your Listings &amp; Applications</h3>
        <div id="employer-jobs-list" className="employer-jobs-grid">
          {!loading && jobs.length === 0 ? (
            <div className="chat-intro-placeholder" style={{ padding: "40px 0" }}>
              <div className="placeholder-icon">💼</div>
              <h4>No Job Listings</h4>
              <p>Post your first part-time job details to start hiring.</p>
            </div>
          ) : (
            jobs.map((job) => (
              <div className="employer-job-row" key={job.id}>
                <div className="employer-job-row-header">
                  <div className="job-header-left">
                    <h4>{job.title}</h4>
                    <p>
                      Posted on: {new Date(job.created_at).toLocaleDateString()} | Category: {job.category} |
                      Payment: ₹{job.payment}/{job.payment_type}
                    </p>
                  </div>
                  <div className="job-header-actions">
                    <button className="btn btn-secondary edit-repost-btn" onClick={() => editRepost(job)}>
                      Edit &amp; Post Copy
                    </button>
                  </div>
                </div>

                <div className="requests-list-container">
                  <h5>Applications Requests:</h5>
                  <JobApplicantsFeed jobId={job.id} />
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
