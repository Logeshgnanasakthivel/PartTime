import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useUI } from "../../context/UIContext";
import { useToast } from "../../context/ToastContext";
import { usePagination } from "../../hooks/usePagination";
import { DEFAULT_AVATAR } from "../../utils/avatar";

const CATEGORIES = [
  { key: "all", icon: "★", name: "All Jobs", isAll: true },
  { key: "Hotel", icon: "🏨", name: "Hotel" },
  { key: "Waiter", icon: "🍽️", name: "Waiter" },
  { key: "Bakery", icon: "🍞", name: "Bakery" },
  { key: "Shopkeeper", icon: "🛍️", name: "Shopkeeper" },
  { key: "Medicals", icon: "💊", name: "Medicals" },
  { key: "Events Audio", icon: "🔊", name: "Events Audio" },
  { key: "Stage Setup", icon: "🏗️", name: "Stage Setup" },
  { key: "Parcel Deliver", icon: "📦", name: "Parcel Deliver" },
  { key: "Food Deliver", icon: "🛵", name: "Food Deliver" },
  { key: "Acting Driver", icon: "🚗", name: "Acting Driver" },
  { key: "Cook", icon: "🍳", name: "Cook" },
  { key: "Maid", icon: "🧹", name: "Maid" },
];

export default function EmployeeHome() {
  const { apiFetch } = useAuth();
  const { openDrawer, openUserProfileModal } = useUI();
  const showToast = useToast();

  const [category, setCategory] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [locationInput, setLocationInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [appliedLocation, setAppliedLocation] = useState("");

  const fetchPage = useCallback(
    async (cursor) => {
      const params = ["limit=20"];
      if (category && category !== "all") params.push(`category=${encodeURIComponent(category)}`);
      if (appliedLocation) params.push(`location=${encodeURIComponent(appliedLocation)}`);
      if (cursor) params.push(`cursor=${encodeURIComponent(cursor)}`);
      return apiFetch(`/api/jobs/all?${params.join("&")}`);
    },
    [apiFetch, category, appliedLocation]
  );

  const { items: jobs, isLoading, hasMore, loadFirstPage, loadMore } = usePagination(fetchPage);

  useEffect(() => {
    loadFirstPage().catch((err) => showToast("Error Fetching Jobs", err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, appliedLocation]);

  const filteredJobs = useMemo(() => {
    if (!appliedSearch) return jobs;
    const q = appliedSearch.toLowerCase();
    return jobs.filter(
      (j) =>
        j.title.toLowerCase().includes(q) ||
        j.company_name.toLowerCase().includes(q) ||
        j.description.toLowerCase().includes(q)
    );
  }, [jobs, appliedSearch]);

  const runSearch = () => {
    setAppliedSearch(searchInput.trim());
    setAppliedLocation(locationInput.trim());
  };

  return (
    <div id="employee-home" className="subview active">
      <div className="search-bar-container">
        <div className="search-input-group">
          <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input
            type="text"
            id="job-search-input"
            placeholder="Search part-time jobs by title or company..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === "Enter") runSearch();
            }}
          />
        </div>
        <div className="search-input-group border-left">
          <svg className="location-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
            <circle cx="12" cy="10" r="3"></circle>
          </svg>
          <input
            type="text"
            id="job-location-input"
            placeholder="Nearby or Enter Selected Location..."
            value={locationInput}
            onChange={(e) => setLocationInput(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === "Enter") runSearch();
            }}
          />
        </div>
        <button id="search-jobs-btn" className="btn btn-primary" onClick={runSearch}>
          Search
        </button>
      </div>

      <section className="categories-section">
        <h3>Trending Categories</h3>
        <div className="categories-container scrollbar-hidden">
          {CATEGORIES.map((c) => (
            <div
              key={c.key}
              className={`category-card${category === c.key ? " active" : ""}`}
              onClick={() => setCategory(c.key)}
            >
              <div className={`category-icon${c.isAll ? " all-icon" : ""}`}>{c.icon}</div>
              <div className="category-name">{c.name}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="jobs-section">
        <div className="section-header">
          <h3>Available Job Offers</h3>
          <span id="jobs-count" className="count-badge">
            {filteredJobs.length} found
          </span>
        </div>
        <div id="jobs-list" className="jobs-grid">
          {filteredJobs.length === 0 ? (
            <div className="chat-intro-placeholder" style={{ gridColumn: "1 / -1", padding: "40px 0" }}>
              <div className="placeholder-icon">🔍</div>
              <h4>No Jobs Found</h4>
              <p>Try clearing filters or search in a different location.</p>
            </div>
          ) : (
            filteredJobs.map((job) => (
              <div key={job.id} className="job-card" onClick={() => openDrawer(job)}>
                <div className="job-card-header">
                  <div>
                    <span className="job-card-category">{job.category}</span>
                    <h4 className="job-card-title">{job.title}</h4>
                  </div>
                  <div>
                    <span className="job-card-pay">₹{job.payment}</span>
                    <span className="job-card-pay-type">per {job.payment_type}</span>
                  </div>
                </div>

                <div
                  className="job-card-employer"
                  style={{ cursor: "pointer" }}
                  title="Click to view employer profile"
                  onClick={(e) => {
                    e.stopPropagation();
                    openUserProfileModal(job.employer_id);
                  }}
                >
                  <img src={job.employer_picture || DEFAULT_AVATAR} alt="Avatar" />
                  <div>
                    <div className="job-card-employer-name">{job.company_name}</div>
                    <div className="job-card-employer-rating">
                      ★ {job.employer_rating.toFixed(1)}{" "}
                      <span style={{ color: "var(--text-muted)", fontSize: "10px" }}>
                        ({job.employer_ratings_count})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="job-card-footer">
                  <span className="badge badge-seek">{job.type_of_work}</span>
                  <div className="job-card-meta">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                      <circle cx="12" cy="10" r="3"></circle>
                    </svg>
                    <span>{job.location}</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        <button
          id="load-more-jobs-btn"
          className="btn btn-secondary"
          style={{ margin: "16px auto 0", display: hasMore ? "block" : "none" }}
          disabled={isLoading}
          onClick={() => loadMore().catch((err) => showToast("Error Fetching Jobs", err.message))}
        >
          {isLoading ? "Loading…" : "Load More"}
        </button>
      </section>
    </div>
  );
}
