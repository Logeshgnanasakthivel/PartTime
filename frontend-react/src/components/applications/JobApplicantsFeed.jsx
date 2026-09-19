import { useCallback, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { useUI } from "../../context/UIContext";
import { useToast } from "../../context/ToastContext";
import { usePagination } from "../../hooks/usePagination";
import { DEFAULT_AVATAR } from "../../utils/avatar";

export default function JobApplicantsFeed({ jobId }) {
  const { apiFetch } = useAuth();
  const { openUserProfileModal, openStudentIdModal, openChatSession, openRatingModal, refreshSignal } = useUI();
  const showToast = useToast();

  const fetchPage = useCallback(
    async (cursor) => {
      const params = ["limit=20"];
      if (cursor) params.push(`cursor=${encodeURIComponent(cursor)}`);
      return apiFetch(`/api/applications/job-requests/${jobId}?${params.join("&")}`);
    },
    [apiFetch, jobId]
  );

  const { items: reqs, isLoading, hasMore, loadFirstPage, loadMore } = usePagination(fetchPage);

  useEffect(() => {
    loadFirstPage().catch(() => {
      /* surfaced inline below via the empty-state text */
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId, refreshSignal]);

  const updateStatus = async (appId, status) => {
    try {
      await apiFetch(`/api/applications/${appId}/status`, { method: "PUT", body: JSON.stringify({ status }) });
      showToast("Success", `Application status updated to ${status}`);
      await loadFirstPage();
    } catch (err) {
      showToast("Failed to update status", err.message);
    }
  };

  if (!isLoading && reqs.length === 0) {
    return (
      <div className="requests-feed">
        <p className="no-chats-msg" style={{ padding: "10px 0", textAlign: "left" }}>
          No requests for this job yet.
        </p>
      </div>
    );
  }

  return (
    <div className="requests-feed">
      {reqs.map((record) => {
        const isStudent = record.employee.is_student;
        const isPending = record.application.status === "pending";
        const isAccepted = record.application.status === "accepted";
        const canRate = isAccepted && !record.application.employer_rated;

        return (
          <div className="request-card" key={record.application.id}>
            <div
              className="request-applicant-info"
              style={{ cursor: "pointer" }}
              title="Click to view full applicant profile"
              onClick={() => openUserProfileModal(record.employee.id)}
            >
              <img src={record.employee.profile_picture || DEFAULT_AVATAR} alt="Avatar" />
              <div className="applicant-details">
                <h5>
                  {record.employee.name}{" "}
                  {isStudent && record.employee.student_id_card && (
                    <button
                      className="student-badge-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        openStudentIdModal(record.employee.student_id_card);
                      }}
                    >
                      Student ID
                    </button>
                  )}
                </h5>
                <div className="applicant-subdetails">
                  <span>Age: {record.employee.age}</span> | <span>Gender: {record.employee.gender}</span> |{" "}
                  <span>Edu: {record.employee.education}</span>
                </div>
                <div className="applicant-rating mt-10">
                  ★ {record.employee.rating_as_employee.toFixed(1)}{" "}
                  <span style={{ color: "var(--text-muted)", fontWeight: 400, fontSize: "10px" }}>
                    ({record.employee.ratings_count_employee})
                  </span>
                </div>
              </div>
            </div>

            <div className="request-actions">
              <button
                className="btn btn-secondary chat-btn"
                onClick={() =>
                  openChatSession(
                    jobId,
                    record.employee.id,
                    record.employee.name,
                    "Application chat",
                    record.employee.profile_picture
                  )
                }
              >
                Chat
              </button>
              {isPending ? (
                <>
                  <button
                    className="btn btn-secondary reject-btn"
                    style={{ borderColor: "var(--accent-red)", color: "var(--accent-red)" }}
                    onClick={() => updateStatus(record.application.id, "rejected")}
                  >
                    Reject
                  </button>
                  <button className="btn btn-primary accept-btn" onClick={() => updateStatus(record.application.id, "accepted")}>
                    Accept
                  </button>
                </>
              ) : (
                <span className={`badge ${isAccepted ? "badge-success" : "badge-danger"}`}>
                  {record.application.status}
                </span>
              )}
              {canRate && (
                <button
                  className="btn btn-primary rate-btn"
                  onClick={() =>
                    openRatingModal(jobId, record.employee.id, "employee", `Rate Employee: ${record.employee.name}`)
                  }
                >
                  Rate Employee
                </button>
              )}
              {isAccepted && record.application.employer_rated && <span className="badge badge-success">Rated</span>}
            </div>
          </div>
        );
      })}
      {hasMore && (
        <button
          className="btn btn-secondary load-more-requests-btn"
          style={{ marginTop: "10px" }}
          disabled={isLoading}
          onClick={() => loadMore()}
        >
          {isLoading ? "Loading…" : "Load More"}
        </button>
      )}
    </div>
  );
}
