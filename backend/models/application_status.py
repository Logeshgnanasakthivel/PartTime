from enum import Enum


class ApplicationStatus(str, Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    REJECTED = "rejected"


# The only legal moves. A decision is final: once accepted or rejected, an application can't
# be flipped again (ratings and chats depend on "accepted" staying true).
ALLOWED_TRANSITIONS = {
    ApplicationStatus.PENDING: {ApplicationStatus.ACCEPTED, ApplicationStatus.REJECTED},
    ApplicationStatus.ACCEPTED: set(),
    ApplicationStatus.REJECTED: set(),
}


def can_transition(current: str, new: str) -> bool:
    try:
        return ApplicationStatus(new) in ALLOWED_TRANSITIONS[ApplicationStatus(current)]
    except ValueError:  # unknown status value stored or requested
        return False


def application_id(job_id: str, employee_id: str) -> str:
    """
    Deterministic id: one employee can hold at most one application per job, enforced by the
    table's primary key itself (see insert_if_absent) rather than by a racy read-then-write.
    """
    return f"{job_id}:{employee_id}"
