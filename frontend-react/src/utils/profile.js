// Shared with AuthContext's isProfileComplete(), which reads it off React state (and can lag one
// render behind a just-saved update) - callers that already have the fresh user object in hand
// (e.g. right after a profile save response) should call this directly instead of trusting a
// context method whose closure may still see the pre-save value.
export function computeProfileComplete(user) {
  if (!user) return false;
  const hasName = user.name && user.name.trim().length > 0;
  const hasAge = user.age && parseInt(user.age) >= 16;
  const hasEducation = user.education && user.education.trim().length > 0;
  const hasAddress = user.address && user.address.trim().length > 0;
  const hasStudentCollege = !user.is_student || (user.college_name && user.college_name.trim().length > 0);
  return !!(hasName && hasAge && hasEducation && hasAddress && hasStudentCollege);
}
