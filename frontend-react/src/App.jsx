import { useAuth } from "./context/AuthContext";
import AuthView from "./components/auth/AuthView";
import MainLayout from "./components/layout/MainLayout";
import JobDetailsDrawer from "./components/jobs/JobDetailsDrawer";
import RatingModal from "./components/modals/RatingModal";
import StudentIdModal from "./components/modals/StudentIdModal";
import UserProfileModal from "./components/modals/UserProfileModal";

export default function App() {
  const { authToken, currentUser, restoring } = useAuth();

  if (restoring) {
    // Nothing to show yet - avoids a flash of the auth form before a saved session is confirmed.
    return <div id="app" className="dark-theme"></div>;
  }

  const verified = !!authToken && !!currentUser && currentUser.phone_verified;

  return (
    <div id="app" className="dark-theme">
      {verified ? <MainLayout /> : <AuthView />}
      <UserProfileModal />
      <JobDetailsDrawer />
      <RatingModal />
      <StudentIdModal />
    </div>
  );
}
