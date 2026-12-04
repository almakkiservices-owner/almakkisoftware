import InstallApp from "./components/InstallApp";
import { registerSW } from "virtual:pwa-register";

registerSW({
    immediate: true,
    onRegisterError(error) {
        console.error("Service worker registration failed:", error);
    }
});

import { AuthProvider, useAuth } from "./context/AuthContext";
import ProfilePopup from "./components/ProfilePopup";
import GuestHome from "./pages/GuestHome";
import Dashboard from "./pages/Dashboard";
import { Toaster } from "react-hot-toast";
import "./styles/global.css";
import BrandLogo from "./components/BrandLogo";
function Application() {
    const { user, profile, loading, error, logout } = useAuth();

    if (loading) {
        return (
            <div className="loading-screen">
                <div className="spinner"/>
                <h2>AL MAKKI</h2>
                <p>Loading your application...</p>
            </div>
        );
    }

    if (user && !profile) {
        return (
            <div className="loading-screen">
                <h2>Unable to load profile</h2>
                <p>{error || "Profile unavailable"}</p>
                <button onClick={() => logout().catch(console.error)}>
                    Sign Out
                </button>
            </div>
        );
    }

    if (!user) {
        return (
            <>
                <div inert="">
                    <GuestHome/>
                </div>
                <ProfilePopup/>
            </>
        );
    }

    return <Dashboard/>;
}

export default function App() {
    return (
        <AuthProvider>
            <Application/>
            <InstallApp/>
            <Toaster position="top-center"/>
        </AuthProvider>
    );
}



