import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

let deferredPrompt = null;

window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredPrompt = event;
    window.dispatchEvent(new Event("almakki-install-ready"));
});

function isStandalone() {
    return window.matchMedia("(display-mode: standalone)").matches ||
        navigator.standalone === true;
}

export default function InstallApp() {
    const [visible, setVisible] = useState(false);
    const [available, setAvailable] = useState(!!deferredPrompt);
    const [installed, setInstalled] = useState(isStandalone);

    useEffect(() => {
        if (isStandalone()) return;

        function openPopup() {
            setAvailable(!!deferredPrompt);
            setVisible(true);
        }

        function ready() {
            setAvailable(true);
        }

        function appInstalled() {
            deferredPrompt = null;
            setInstalled(true);
            setVisible(false);
        }

        const timer = setTimeout(openPopup, 2500);

        window.addEventListener("almakki-open-install", openPopup);
        window.addEventListener("almakki-install-ready", ready);
        window.addEventListener("appinstalled", appInstalled);

        return () => {
            clearTimeout(timer);
            window.removeEventListener("almakki-open-install", openPopup);
            window.removeEventListener("almakki-install-ready", ready);
            window.removeEventListener("appinstalled", appInstalled);
        };
    }, []);

    async function install() {
        if (!deferredPrompt) return;

        const prompt = deferredPrompt;
        deferredPrompt = null;

        try {
            await prompt.prompt();

            const choice = await prompt.userChoice;

            if (choice.outcome === "accepted") {
                setInstalled(true);
                setVisible(false);
            }
        } catch (error) {
            console.error("Installation failed", error);
        } finally {
            setAvailable(false);
        }
    }

    if (!visible || installed) return null;

    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);

    return (
        <div className="install-app-overlay">
            <div className="install-app-popup"
                role="dialog"
                aria-label="Install Al Makki">

                <button
                    className="install-app-close"
                    aria-label="Close"
                    onClick={() => setVisible(false)}>
                    <X size={22}/>
                </button>

                <img
                    src="/logo.png"
                    alt="Al Makki"
                    className="install-app-logo"
                />

                <h2>Install Al Makki</h2>
                <h4>Products & Services</h4>

                <p>
                    Install our application for faster access
                    and instant notifications.
                </p>

                {available ? (
                    <button
                        className="install-app-button"
                        onClick={install}>
                        <Download size={21}/>
                        Install Application
                    </button>
                ) : (
                    <div style={{
                        background: "#eef7f1",
                        color: "#075032",
                        padding: "16px",
                        borderRadius: "12px",
                        lineHeight: "1.7"
                    }}>
                        <strong>Installation Instructions</strong>

                        <p>
                            {ios
                                ? "Open Safari, tap Share and select Add to Home Screen."
                                : "Open your browser menu and select Install App or Add to Home Screen, if available."}
                        </p>
                    </div>
                )}

                <button
                    className="install-app-skip"
                    onClick={() => setVisible(false)}>
                    Continue in Browser
                </button>
            </div>
        </div>
    );
}
