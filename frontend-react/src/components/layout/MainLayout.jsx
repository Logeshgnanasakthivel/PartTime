import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useUI } from "../../context/UIContext";
import { useToast } from "../../context/ToastContext";
import Sidebar from "./Sidebar";
import Header from "./Header";
import EmployeeHome from "../views/EmployeeHome";
import MyApplications from "../views/MyApplications";
import EmployerDashboard from "../views/EmployerDashboard";
import PostJobView from "../views/PostJobView";
import ChatsView from "../views/ChatsView";
import ProfileView from "../views/ProfileView";

const VIEW_COMPONENTS = {
  "employee-home": EmployeeHome,
  "my-applications": MyApplications,
  "employer-dashboard": EmployerDashboard,
  "post-job-view": PostJobView,
  "chats-view": ChatsView,
  "profile-view": ProfileView,
};

export default function MainLayout() {
  const { activeView, setActiveView, markNavBase } = useUI();
  const { isProfileComplete } = useAuth();
  const showToast = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Mirrors the old enterMainInterface(): every entry into the main app (this component mounts
  // fresh each time `verified` flips true - after login, OTP verify, or session restore)
  // unconditionally lands on a deterministic view, exactly like the original always did - never
  // silently trusting whatever `activeView` happened to be left over from a previous session in
  // the same tab (UIProvider sits above the login/logout boundary, so without this a still-open
  // tab that logs out and a different account logs back in would otherwise reopen on whatever
  // view the previous account last had active).
  //
  // markNavBase() makes the view set just below the new "floor" for the browser/hardware back
  // button - so re-entering the app after a logout starts a fresh back-stack instead of piling
  // onto whatever the previous session had pushed.
  useEffect(() => {
    markNavBase();
    if (!isProfileComplete()) {
      setActiveView("profile-view");
      showToast(
        "Profile Incomplete",
        "Please complete your profile details (Age, Highest Qualification, and Address) before using the portal.",
        10000
      );
    } else {
      setActiveView("employee-home", { force: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ActiveComponent = VIEW_COMPONENTS[activeView] || EmployeeHome;

  return (
    <div id="main-view" className="view active">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <main className="content-area">
        <Header onOpenMenu={() => setMobileOpen(true)} />
        <ActiveComponent />
      </main>
    </div>
  );
}
