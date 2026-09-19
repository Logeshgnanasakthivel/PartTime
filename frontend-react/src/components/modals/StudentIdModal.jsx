import { useUI } from "../../context/UIContext";

export default function StudentIdModal() {
  const { studentIdImage, closeStudentIdModal } = useUI();

  return (
    <div id="student-id-modal" className={`modal${studentIdImage ? " active" : ""}`}>
      <div className="modal-content">
        <h3>Student ID Card Verification</h3>
        <div className="id-card-view-container">
          <img id="student-id-modal-image" src={studentIdImage || undefined} alt="Student ID Card" />
        </div>
        <div className="modal-footer">
          <button id="close-id-modal" className="btn btn-primary" onClick={closeStudentIdModal}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
