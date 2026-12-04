import { Download } from "lucide-react";
import EnableNotifications from "../components/EnableNotifications";
import BrandLogo from "../components/BrandLogo";
import { lazy, Suspense } from "react";
const PrivateChat = lazy(() => import("../components/PrivateChat"));
const MyQuotations = lazy(() => import("../components/MyQuotations"));
const Gallery = lazy(() => import("../components/Gallery"));
const Customers = lazy(() => import("../components/Customers"));
const ManageQuotations = lazy(() => import("../components/ManageQuotations"));
const CustomizedUmrah = lazy(() => import("../components/CustomizedUmrah"));
const ManagePackages = lazy(() => import("../components/ManagePackages"));
const UmrahPackages = lazy(() => import("../components/UmrahPackages"));
import AnnouncementChannel from "../components/AnnouncementChannel";
import { useState } from "react";
import {
    LayoutDashboard, Plane, FileText,
    Images, MessageCircle, Bell, Users,
    Settings, LogOut, Menu, X, Megaphone,
    ShieldCheck, UserRound
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";

export default function Dashboard() {

    const { profile, isAdmin, logout } = useAuth();

    const [page, setPage] = useState("Dashboard");
    const [menuOpen, setMenuOpen] = useState(false);

    const customerMenu = [
        ["Dashboard", LayoutDashboard],
        ["Umrah Packages", Plane],
        ["Customized Umrah", FileText],
        ["My Quotations", FileText],
        ["Gallery", Images],
        
        
        ["Chat with Admin", MessageCircle], ["My Profile", UserRound]
    ];

    const adminMenu = [
        ["Dashboard", LayoutDashboard],
        
        ["Manage Packages", Plane],
        ["Quotations", FileText],
        ["Gallery", Images],
        ["Announcements", Megaphone],
        ["Users", Users],
        
        
        ["Chats", MessageCircle], ["Settings", Settings]
    ];

    const menu = isAdmin ? adminMenu : customerMenu;

    return (
        <div className="dashboard-layout">

            {menuOpen && (
                <div
                    className="mobile-overlay"
                    onClick={() => setMenuOpen(false)}
                />
            )}

            <aside className={`sidebar ${menuOpen ? "open" : ""}`}>

                <div className="sidebar-brand"><BrandLogo size={160}/></div>

                <div className="role-label">
                    {isAdmin ? <ShieldCheck size={17} /> : <UserRound size={17} />}
                    {isAdmin ? "Administrator" : "Customer Portal"}
                </div>

                <nav>
                    {menu.map(([name, Icon]) => (
                        <button
                            key={name}
                            className={page === name ? "selected" : ""}
                            onClick={() => {
                                setPage(name);
                                setMenuOpen(false);
                            }}
                        >
                            <Icon size={20} />
                            {name}
                        </button>
                    ))}
                </nav>

                                {!(window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true) && (
                    <button
                        className="sidebar-install-button"
                        onClick={() => {
                            setMenuOpen(false);
                            window.dispatchEvent(
                                new Event("almakki-open-install")
                            );
                        }}
                    >
                        <Download size={20}/>
                        Install App
                    </button>
                )}

                <EnableNotifications/><button
                    className="logout-button"
                    onClick={() => logout().catch(err => toast.error(err.message))}
                >
                    <LogOut size={20} />
                    Logout
                </button>

            </aside>

            <main className="dashboard-main">

                <header className="topbar">

                    <button
                        className="mobile-menu-button"
                        aria-label="Toggle menu"
                        onClick={() => setMenuOpen(!menuOpen)}
                    >
                        {menuOpen ? <X /> : <Menu />}
                    </button>

                    <h3>{page}</h3>

                    <div className="topbar-right">
                        <button
                            className="notification-button"
                            aria-label="Notifications"
                            onClick={() => setPage("Notifications")}
                        >
                            <Bell size={22} />
                        </button>

                        <div className="avatar">
                            {profile?.full_name?.[0]?.toUpperCase() || "A"}
                        </div>

                        <div className="user-details">
                            <strong>{profile?.full_name}</strong>
                            <small>{isAdmin ? "Admin" : "Customer"}</small>
                        </div>
                    </div>

                </header>

                <div className="dashboard-content">

                    {page === "Chats" || page === "Chat with Admin" ? (<Suspense fallback={<div className="fast-loader">Loading...</div>}><PrivateChat/></Suspense>) : page === "My Quotations" ? (<Suspense fallback={<div className="fast-loader">Loading...</div>}><MyQuotations/></Suspense>) : page === "Gallery" ? (<Suspense fallback={<div className="fast-loader">Loading...</div>}><Gallery/></Suspense>) : page === "Users" ? (<Suspense fallback={<div className="fast-loader">Loading...</div>}><Customers/></Suspense>) : page === "Quotations" ? (<Suspense fallback={<div className="fast-loader">Loading...</div>}><ManageQuotations/></Suspense>) : page === "Customized Umrah" ? (<Suspense fallback={<div className="fast-loader">Loading...</div>}><CustomizedUmrah onNavigate={setPage}/></Suspense>) : page === "Manage Packages" ? (<Suspense fallback={<div className="fast-loader">Loading...</div>}><ManagePackages/></Suspense>) : page === "Umrah Packages" ? (<Suspense fallback={<div className="fast-loader">Loading...</div>}><UmrahPackages onNavigate={setPage}/></Suspense>) : page === "Announcements" || page === "Dashboard" ? (<AnnouncementChannel/>) : page === "Dashboard" ? (
                        <>
                            <section className="welcome-banner">
                                <span>AL MAKKI PRODUCTS & SERVICES</span>

                                <h1>
                                    Welcome, {profile?.full_name}
                                </h1>

                                <p>
                                    {isAdmin
                                        ? "Manage your business from one dashboard."
                                        : "Explore our services and plan your next journey."}
                                </p>
                            </section>

                            <div className="feature-grid">
                                {menu.slice(1).map(([name, Icon]) => (
                                    <button
                                        className="feature-card"
                                        key={name}
                                        onClick={() => setPage(name)}
                                    >
                                        <div className="feature-icon">
                                            <Icon size={27} />
                                        </div>
                                        <h3>{name}</h3>
                                        <p>Open {name.toLowerCase()}</p>
                                    </button>
                                ))}
                            </div>
                        </>
                    ) : (
                        <section className="page-panel">
                            <h2>{page}</h2>
                            <p>This module will be connected in the next development stage.</p>
                        </section>
                    )}

                </div>

            </main>

        </div>
    );
}





















