import { useState } from "react";
import {
    Eye, EyeOff, Mail, LockKeyhole,
    UserRound, Phone, Plane, ShieldCheck
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";

export default function AuthPage() {
    const { login, register } = useAuth();

    const [mode, setMode] = useState("login");
    const [showPassword, setShowPassword] = useState(false);
    const [busy, setBusy] = useState(false);

    const [form, setForm] = useState({
        name: "",
        phone: "",
        email: "",
        password: "",
        confirmPassword: ""
    });

    function update(e) {
        setForm({
            ...form,
            [e.target.name]: e.target.value
        });
    }

    async function submit(e) {
        e.preventDefault();

        if (mode === "register") {
            if (form.password.length < 8) {
                return toast.error("Use at least 8 password characters");
            }

            if (form.password !== form.confirmPassword) {
                return toast.error("Passwords do not match");
            }
        }

        setBusy(true);

        try {
            if (mode === "login") {
                await login(form.email.trim(), form.password);
                toast.success("Login successful");
            } else {
                const data = await register(
                    form.name.trim(),
                    form.phone.trim(),
                    form.email.trim(),
                    form.password
                );

                if (!data.session) {
                    toast.success("Check your email to verify your account");
                    setMode("login");
                } else {
                    toast.success("Registration successful");
                }
            }
        } catch (error) {
            toast.error(error.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <main className="auth-page">

            <section className="auth-brand">

                <div className="brand-icon">
                    <Plane size={42} />
                </div>

                <h1>AL MAKKI</h1>
                <h3>PRODUCTS & SERVICES</h3>

                <div className="gold-line" />

                <h2>Your Journey Begins Here</h2>

                <p>
                    Customized Umrah, travel assistance
                    and professional online services.
                </p>

                <div className="secure-label">
                    <ShieldCheck size={20} />
                    Secure Customer Portal
                </div>

            </section>

            <section className="auth-section">

                <div className="auth-card">

                    <div className="auth-tabs">
                        <button
                            type="button"
                            className={mode === "login" ? "active" : ""}
                            onClick={() => setMode("login")}
                        >
                            Login
                        </button>

                        <button
                            type="button"
                            className={mode === "register" ? "active" : ""}
                            onClick={() => setMode("register")}
                        >
                            Register
                        </button>
                    </div>

                    <h2>
                        {mode === "login"
                            ? "Welcome Back"
                            : "Create Your Account"}
                    </h2>

                    <p className="muted">
                        {mode === "login"
                            ? "Sign in to your Al Makki account"
                            : "Register to access our services"}
                    </p>

                    <form onSubmit={submit}>

                        {mode === "register" && (
                            <>
                                <label>Full Name</label>

                                <div className="input-box">
                                    <UserRound size={19} />
                                    <input
                                        name="name"
                                        placeholder="Enter full name"
                                        value={form.name}
                                        onChange={update}
                                        required
                                    />
                                </div>

                                <label>Mobile Number</label>

                                <div className="input-box">
                                    <Phone size={19} />
                                    <input
                                        type="tel"
                                        name="phone"
                                        placeholder="+91"
                                        value={form.phone}
                                        onChange={update}
                                        required
                                    />
                                </div>
                            </>
                        )}

                        <label>Email Address</label>

                        <div className="input-box">
                            <Mail size={19} />
                            <input
                                type="email"
                                name="email"
                                placeholder="Enter email address"
                                value={form.email}
                                onChange={update}
                                autoComplete="email"
                                required
                            />
                        </div>

                        <label>Password</label>

                        <div className="input-box">
                            <LockKeyhole size={19} />

                            <input
                                type={showPassword ? "text" : "password"}
                                name="password"
                                placeholder="Enter password"
                                value={form.password}
                                onChange={update}
                                autoComplete={mode === "login"
                                    ? "current-password"
                                    : "new-password"}
                                required
                            />

                            <button
                                type="button"
                                className="eye-button"
                                aria-label="Toggle password visibility"
                                onClick={() =>
                                    setShowPassword(!showPassword)
                                }
                            >
                                {showPassword
                                    ? <EyeOff size={19} />
                                    : <Eye size={19} />}
                            </button>
                        </div>

                        {mode === "register" && (
                            <>
                                <label>Confirm Password</label>

                                <div className="input-box">
                                    <LockKeyhole size={19} />
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        name="confirmPassword"
                                        placeholder="Confirm password"
                                        value={form.confirmPassword}
                                        onChange={update}
                                        autoComplete="new-password"
                                        required
                                    />
                                </div>
                            </>
                        )}

                        <button
                            className="primary-button"
                            disabled={busy}
                            type="submit"
                        >
                            {busy
                                ? "Please wait..."
                                : mode === "login"
                                ? "Sign In"
                                : "Create Account"}
                        </button>

                    </form>

                    <footer>
                        Al Makki Products & Services
                    </footer>

                </div>

            </section>

        </main>
    );
}
