import { useCallback, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useUI } from "../../context/UIContext";
import { useToast } from "../../context/ToastContext";
import { usePagination } from "../../hooks/usePagination";

export default function MyApplications() {
  const { apiFetch } = useAuth();
  const { openChatSession, openRatingModal, refreshSignal } = useUI();
  const showToast = useToast();

  const fetchPage = useCallback(
    async (cursor) => {
      const params = ["limit=20"];
      if (cursor) params.push(`cursor=${encodeURIComponent(cursor)}`);
      return apiFetch(`/api/applications/my-applications?${params.join("&")}`);
    },
    [apiFetch]
  );

  const { items: apps, isLoading, hasMore, loadFirstPage, loadMore } = usePagination(fetchPage);

  useEffect(() => {
    loadFirstPage().catch((err) => showToast("Error Fetching Applications", err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal]);

  return (
    <div id="my-applications" className="subview active">
      <div id="my-applications-list" className="applications-list-container">
        {apps.length === 0 ? (
          <div className="chat-intro-placeholder" style={{ padding: "40px 0" }}>
            <div className="placeholder-icon">📁</div>
            <h4>No Applications</h4>
            <p>You haven't applied for any part-time jobs yet.</p>
          </div>
        ) : (
          apps.map((record) => {
            const isAccepted = record.application.status === "accepted";
            const canRate = isAccepted && !record.application.employee_rated;
            let statusBadgeClass = "badge-pending";
            if (record.application.status === "accepted") statusBadgeClass = "badge-success";
            if (record.application.status === "rejected") statusBadgeClass = "badge-danger";

            return (
              <div className="application-row" key={record.application.id}>
                <div className="application-job-brief">
                  <h4>{record.job.title}</h4>
                  <div className="application-job-details">
                    <span>
                      <strong>Company:</strong> {record.job.company_name}
                    </span>
                    <span>
                      <strong>Payment:</strong> ₹{record.job.payment} / {record.job.payment_type}
                    </span>
                    <span>
                      <strong>Location:</strong> {record.job.location}
                    </span>
                  </div>
                </div>
                <div className="app-action-box">
                  <span className={`badge ${statusBadgeClass}`}>{record.application.status}</span>
                  <button
                    className="btn btn-secondary chat-btn"
                    onClick={() =>
                      openChatSession(
                        record.job.id,
                        record.job.employer_id,
                        record.employer.name,
                        record.job.title,
                        record.employer.profile_picture
                      )
                    }
                  >
                    Chat
                  </button>
                  {canRate && (
                    <button
                      className="btn btn-primary rate-btn"
                      onClick={() =>
                        openRatingModal(
                          record.job.id,
                          record.job.employer_id,
                          "employer",
                          `Rate Employer: ${record.employer.name}`
                        )
                      }
                    >
                      Rate Employer
                    </button>
                  )}
                  {isAccepted && record.application.employee_rated && <span className="badge badge-success">Rated</span>}
                </div>
              </div>
            );
          })
        )}
      </div>
      <button
        id="load-more-applications-btn"
        className="btn btn-secondary"
        style={{ margin: "16px auto 0", display: hasMore ? "block" : "none" }}
        disabled={isLoading}
        onClick={() => loadMore().catch((err) => showToast("Error Fetching Applications", err.message))}
      >
        {isLoading ? "Loading…" : "Load More"}
      </button>
    </div>
  );
}
