import BrandLogo from "./BrandLogo";
import { useState } from "react";
import {
    UserRound, Phone, LockKeyhole,
    Eye, EyeOff, ShieldCheck
} from "lucide-react";
import { supabase } from "../config/supabase";
import toast from "react-hot-toast";

export default function ProfilePopup() {
    const [mode, setMode] = useState("login");
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [visible, setVisible] = useState(false);
    const [busy, setBusy] = useState(false);

    async function submit(e) {
        e.preventDefault();

        const number = phone.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");

        if (mode !== "admin" && !/^[6-9]\d{9}$/.test(number)) {
            return toast.error("Enter a valid Indian mobile number");
        }

        if (mode === "register" && !name.trim()) {
            return toast.error("Enter your full name");
        }

        if (mode === "register" && password.length < 8) {
            return toast.error("Password must contain at least 8 characters");
        }

        const loginEmail = mode === "admin"
            ? email.trim()
            : `${number}@example.com`;

        setBusy(true);

        try {
            if (mode === "register") {
                const { data, error } = await supabase.auth.signUp({
                    email: loginEmail,
                    password,
                    options: {
                        data: {
                            full_name: name.trim(),
                            phone: "+91" + number
                        }
                    }
                });

                if (error) throw error;

                if (!data.session) {
                    throw new Error("Registration requires email confirmation. Check authentication settings.");
                }

                toast.success("Profile completed successfully");
            } else {
                const { error } = await supabase.auth.signInWithPassword({
                    email: loginEmail,
                    password
                });

                if (error) throw error;

                toast.success("Login successful");
            }
        } catch (error) {
            console.error("Authentication error:", error.code, error.message); toast.error(error.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="profile-overlay">
            <section className="profile-popup"
                role="dialog"
                aria-modal="true"
                aria-labelledby="profile-heading">

                <div className="profile-popup-icon">
                    {mode === "admin"
                        ? <ShieldCheck size={32}/>
                        : <UserRound size={32}/>}
                </div>

                <h2 id="profile-heading">
                    {mode === "register"
                        ? "Complete Your Profile"
                        : mode === "admin"
                        ? "Administrator Login"
                        : "Welcome Back"}
                </h2>

                <BrandLogo size={130}/><p className="profile-subtitle">
                    Welcome to Al Makki Products & Services
                </p>

                <form onSubmit={submit}>

                    {mode === "register" && (
                        <>
                            <label>Full Name</label>
                            <div className="input-box">
                                <UserRound size={19}/>
                                <input
                                    value={name}
                                    onChange={e => setName(e.target.value)}
                                    placeholder="Enter your full name"
                                    autoComplete="name"
                                    required
                                />
                            </div>
                        </>
                    )}

                    {mode !== "admin" ? (
                        <>
                            <label>Mobile Number</label>
                            <div className="input-box">
                                <Phone size={19}/>
                                <span>+91</span>
                                <input
                                    type="tel"
                                    value={phone}
                                    onChange={e => setPhone(e.target.value)}
                                    placeholder="Enter mobile number"
                                    autoComplete="tel-national"
                                    required
                                />
                            </div>
                        </>
                    ) : (
                        <>
                            <label>Admin Email</label>
                            <div className="input-box">
                                <input
                                    type="email"
                                    value={email}
                                    onChange={e => setEmail(e.target.value)}
                                    placeholder="Enter admin email"
                                    required
                                />
                            </div>
                        </>
                    )}

                    <label>
                        {mode === "register"
                            ? "Create Password"
                            : "Password"}
                    </label>

                    <div className="input-box">
                        <LockKeyhole size={19}/>

                        <input
                            type={visible ? "text" : "password"}
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            placeholder="Enter password"
                            autoComplete={mode === "register"
                                ? "new-password"
                                : "current-password"}
                            required
                        />

                        <button
                            type="button"
                            className="eye-button"
                            aria-label="Toggle password visibility"
                            onClick={() => setVisible(!visible)}
                        >
                            {visible ? <EyeOff size={19}/> : <Eye size={19}/>}
                        </button>
                    </div>

                    <button
                        type="submit"
                        className="primary-button"
                        disabled={busy}
                    >
                        {busy
                            ? "Please wait..."
                            : mode === "register"
                            ? "Complete Profile"
                            : "Login"}
                    </button>

                </form>

                <div className="profile-switch">
                    <button onClick={() => {
                        setMode(mode === "register" ? "login" : "register");
                        setPassword("");
                    }}>
                        {mode === "register"
                            ? "Already have a profile? Login"
                            : "New User? Create Profile"}
                    </button>
                </div>

                <button
                    className="admin-login-link"
                    onClick={() => {
                        setMode(mode === "admin" ? "login" : "admin");
                        setPassword("");
                    }}
                >
                    {mode === "admin"
                        ? "Customer Registration"
                        : "Administrator Login"}
                </button>

            </section>
        </div>
    );
}




