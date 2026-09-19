import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useUI } from "../../context/UIContext";
import { useToast } from "../../context/ToastContext";

export default function RatingModal() {
  const { apiFetch } = useAuth();
  const { ratingModal, closeRatingModal, triggerRefresh } = useUI();
  const showToast = useToast();

  const [stars, setStars] = useState(5);
  const [review, setReview] = useState("");

  useEffect(() => {
    if (ratingModal) {
      setStars(5);
      setReview("");
    }
  }, [ratingModal]);

  const submit = async (e) => {
    e.preventDefault();
    if (!ratingModal) return;
    try {
      await apiFetch("/api/ratings/submit", {
        method: "POST",
        body: JSON.stringify({
          job_id: ratingModal.jobId,
          target_user_id: ratingModal.targetUserId,
          rating: stars,
          review: review.trim(),
          role: ratingModal.role,
        }),
      });
      showToast("Thank You", "Your rating has been submitted.");
      closeRatingModal();
      triggerRefresh();
    } catch (err) {
      showToast("Submit Rating Failed", err.message);
    }
  };

  return (
    <div id="rating-modal" className={`modal${ratingModal ? " active" : ""}`}>
      <div className="modal-content">
        {ratingModal && (
          <>
            <h3 id="rating-modal-title">{ratingModal.title}</h3>
            <p>Provide a review for the job completed.</p>
            <form id="rating-form" onSubmit={submit}>
              <div className="rating-stars-selection">
                {[1, 2, 3, 4, 5].map((v) => (
                  <span
                    key={v}
                    className={`star-select${v <= stars ? " active" : ""}`}
                    onClick={() => setStars(v)}
                  >
                    ★
                  </span>
                ))}
              </div>

              <div className="form-group mt-10">
                <label htmlFor="rating-review-text">Write a short review</label>
                <textarea
                  id="rating-review-text"
                  rows="3"
                  placeholder="Describe your experience working together..."
                  required
                  value={review}
                  onChange={(e) => setReview(e.target.value)}
                ></textarea>
              </div>

              <div className="modal-footer">
                <button type="button" id="close-rating-modal" className="btn btn-text" onClick={closeRatingModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Submit Rating
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
