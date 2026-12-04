import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

let deferredPrompt = null;

window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredPrompt = event;
    window.dispatchEvent(new Event("almakki-install-ready"));
});

export default function InstallApp() {
    const [visible, setVisible] = useState(false);
    const [installed, setInstalled] = useState(false);

    useEffect(() => {
        const standalone =
            window.matchMedia("(display-mode: standalone)").matches ||
            window.navigator.standalone === true;

        if (standalone) {
            setInstalled(true);
            return;
        }

        let timer;

        function showPopup() {
            clearTimeout(timer);

            if (deferredPrompt) {
                timer = setTimeout(() => {
                    setVisible(true);
                }, 2000);
            }
        }

        function appInstalled() {
            deferredPrompt = null;
            clearTimeout(timer);
            setInstalled(true);
            setVisible(false);
        }

        window.addEventListener(
            "almakki-install-ready",
            showPopup
        );

        window.addEventListener(
            "appinstalled",
            appInstalled
        );

        function openFromMenu() {
            if (deferredPrompt) {
                setVisible(true);
            } else {
                alert("To install Al Makki, open your browser menu and select Install App or Add to Home Screen, if available.");
            }
        }

        window.addEventListener(
            "almakki-open-install",
            openFromMenu
        );

        showPopup();

        return () => {
            clearTimeout(timer);

            window.removeEventListener(
                "almakki-install-ready",
                showPopup
            );

            window.removeEventListener(
                "appinstalled",
                appInstalled
            );
        };
    }, []);

    async function install() {
        if (!deferredPrompt) return;

        const prompt = deferredPrompt;

        try {
            await prompt.prompt();

            const choice = await prompt.userChoice;

            if (choice.outcome === "accepted") {
                setInstalled(true);
            }

        } catch (error) {
            console.error("Installation failed", error);
        } finally {
            deferredPrompt = null;
            setVisible(false);
        }
    }

    if (!visible || installed) return null;

    return (
        <div className="install-app-overlay">
            <div
                className="install-app-popup"
                role="dialog"
                aria-modal="true"
                aria-label="Install Al Makki"
            >
                <button
                    className="install-app-close"
                    aria-label="Close installation popup"
                    onClick={() => setVisible(false)}
                >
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
                    Install our application for faster access,
                    instant notifications and a better experience.
                </p>

                <button
                    className="install-app-button"
                    onClick={install}
                >
                    <Download size={21}/>
                    Install Application
                </button>

                <button
                    className="install-app-skip"
                    onClick={() => setVisible(false)}
                >
                    Continue in Browser
                </button>
            </div>
        </div>
    );
}

