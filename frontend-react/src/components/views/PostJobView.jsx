import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useUI } from "../../context/UIContext";
import { useToast } from "../../context/ToastContext";

const CATEGORY_OPTIONS = [
  "Hotel",
  "Waiter",
  "Bakery",
  "Shopkeeper",
  "Medicals",
  "Events Audio",
  "Stage Setup",
  "Parcel Deliver",
  "Food Deliver",
  "Acting Driver",
  "Cook",
  "Maid",
];

const emptyForm = {
  title: "",
  category: "Hotel",
  payment: "",
  payment_type: "hourly",
  type_of_work: "On-site",
  contact: "",
  company_name: "",
  company_location: "",
  address: "",
  description: "",
  requirements: "",
};

export default function PostJobView() {
  const { apiFetch } = useAuth();
  const { setActiveView, postJobPrefill, setPostJobPrefill } = useUI();
  const showToast = useToast();

  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (postJobPrefill) {
      const job = postJobPrefill;
      setForm({
        title: job.title || "",
        category: job.category || "Hotel",
        payment: job.payment ?? "",
        payment_type: job.payment_type || "hourly",
        type_of_work: job.type_of_work || "On-site",
        contact: job.contact || "",
        company_name: job.company_name || "",
        company_location: job.company_location || "",
        address: job.address || "",
        description: job.description || "",
        requirements: job.requirements || "",
      });
      setPostJobPrefill(null);
    }
  }, [postJobPrefill, setPostJobPrefill]);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const payload = {
      title: form.title.trim(),
      category: form.category,
      description: form.description.trim(),
      requirements: form.requirements.trim(),
      payment: parseFloat(form.payment),
      payment_type: form.payment_type,
      type_of_work: form.type_of_work,
      contact: form.contact.trim(),
      company_name: form.company_name.trim(),
      company_location: form.company_location.trim(),
      address: form.address.trim(),
      location: form.company_location.trim(),
    };
    try {
      await apiFetch("/api/jobs/post", { method: "POST", body: JSON.stringify(payload) });
      showToast("Success", "Your job post is now live!");
      setForm(emptyForm);
      setActiveView("employer-dashboard");
    } catch (err) {
      showToast("Job Post Failed", err.message);
    }
  };

  const cancel = () => {
    setForm(emptyForm);
    setActiveView("employer-dashboard");
  };

  return (
    <div id="post-job-view" className="subview active">
      <div className="card form-card">
        <h3 id="job-form-title">Create a Part-Time Job Posting</h3>
        <form id="post-job-form" onSubmit={submit}>
          <div className="form-grid">
            <div className="form-group">
              <label htmlFor="job-title">Job Title *</label>
              <input
                type="text"
                id="job-title"
                placeholder="e.g. Delivery Executive, Weekend Waiter"
                required
                value={form.title}
                onChange={update("title")}
              />
            </div>
            <div className="form-group">
              <label htmlFor="job-category">Category *</label>
              <select id="job-category" required value={form.category} onChange={update("category")}>
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="job-payment">Payment (₹) *</label>
              <input
                type="number"
                id="job-payment"
                placeholder="e.g. 500"
                required
                value={form.payment}
                onChange={update("payment")}
              />
            </div>
            <div className="form-group">
              <label htmlFor="job-payment-type">Payment Type</label>
              <select id="job-payment-type" value={form.payment_type} onChange={update("payment_type")}>
                <option value="hourly">per Hour</option>
                <option value="daily">per Day</option>
                <option value="fixed">Fixed Project Rate</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="job-type-work">Type of Work</label>
              <select id="job-type-work" value={form.type_of_work} onChange={update("type_of_work")}>
                <option value="On-site">On-site</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="job-contact">Contact Phone / Details *</label>
              <input
                type="text"
                id="job-contact"
                placeholder="Phone or email to reach you"
                required
                value={form.contact}
                onChange={update("contact")}
              />
            </div>
            <div className="form-group">
              <label htmlFor="job-company-name">Company / Employer Name *</label>
              <input
                type="text"
                id="job-company-name"
                placeholder="e.g. Anil Cafe, Self"
                required
                value={form.company_name}
                onChange={update("company_name")}
              />
            </div>
            <div className="form-group">
              <label htmlFor="job-company-location">Company Location (City/Area) *</label>
              <input
                type="text"
                id="job-company-location"
                placeholder="e.g. Adyar, Chennai"
                required
                value={form.company_location}
                onChange={update("company_location")}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="job-address">Full Address where Job takes place *</label>
            <textarea
              id="job-address"
              rows="2"
              placeholder="Complete address for the employee to visit..."
              required
              value={form.address}
              onChange={update("address")}
            ></textarea>
          </div>
          <div className="form-group">
            <label htmlFor="job-description">Job Description *</label>
            <textarea
              id="job-description"
              rows="3"
              placeholder="Describe the responsibilities, schedule, details..."
              required
              value={form.description}
              onChange={update("description")}
            ></textarea>
          </div>
          <div className="form-group">
            <label htmlFor="job-requirements">Requirements</label>
            <textarea
              id="job-requirements"
              rows="2"
              placeholder="e.g. Must have a smartphone and two-wheeler, good english communication..."
              value={form.requirements}
              onChange={update("requirements")}
            ></textarea>
          </div>

          <div className="form-actions mt-20">
            <button type="button" id="cancel-job-btn" className="btn btn-secondary" onClick={cancel}>
              Cancel
            </button>
            <button type="submit" id="submit-job-btn" className="btn btn-primary">
              Post Job
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
