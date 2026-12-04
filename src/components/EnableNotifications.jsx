import { useEffect, useState, useRef } from "react";
import { supabase } from "../config/supabase";
import { useAuth } from "../context/AuthContext";

function convertKey(key) {
    const padding = "=".repeat((4 - key.length % 4) % 4);
    const base64 = (key + padding)
        .replace(/-/g, "+")
        .replace(/_/g, "/");

    return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
}

function keysMatch(oldKey, newKey) {
    if (!oldKey) return false;

    const bytes = new Uint8Array(oldKey);

    return bytes.length === newKey.length &&
        bytes.every((value, index) => value === newKey[index]);
}

export default function EnableNotifications() {
    const { user } = useAuth();

    const [permission, setPermission] = useState("Checking");
    const [worker, setWorker] = useState("Checking");
    const [keyStatus, setKeyStatus] = useState("Checking");
    const [status, setStatus] = useState("Not registered");
    const [error, setError] = useState("");
    const [registered, setRegistered] = useState(false);
    const [busy, setBusy] = useState(false);

    const lock = useRef(false);

    async function registerDevice(requestPermission = false) {
        if (!user || lock.current) return;

        lock.current = true;

        setBusy(true);
        setError("");

        try {
            if (!window.isSecureContext) {
                throw new Error("HTTPS is required");
            }

            if (
                !("Notification" in window) ||
                !("serviceWorker" in navigator) ||
                !("PushManager" in window)
            ) {
                throw new Error("Browser does not support push notifications");
            }

            let currentPermission = Notification.permission;

            if (
                requestPermission &&
                currentPermission === "default"
            ) {
                currentPermission =
                    await Notification.requestPermission();
            }

            setPermission(currentPermission);

            if (currentPermission !== "granted") {
                throw new Error(
                    currentPermission === "denied"
                        ? "Notifications blocked. Allow them in Chrome site settings."
                        : "Tap Enable Notifications to continue."
                );
            }

            const key = (
                import.meta.env.VITE_VAPID_PUBLIC_KEY || ""
            ).trim();

            if (!/^[A-Za-z0-9_-]{87}$/.test(key)) {
                setKeyStatus("Invalid");
                throw new Error("VAPID public key missing or invalid");
            }

            setKeyStatus("Valid");

            const newKey = convertKey(key);

            setWorker("Waiting");

            const registration = await Promise.race([
                navigator.serviceWorker.ready,
                new Promise((_, reject) =>
                    setTimeout(() => reject(
                        new Error("Service worker not ready after 15 seconds")
                    ), 15000)
                )
            ]);

            setWorker("Ready");

            let subscription =
                await registration.pushManager.getSubscription();

            if (
                subscription &&
                !keysMatch(
                    subscription.options.applicationServerKey,
                    newKey
                )
            ) {
                const oldEndpoint = subscription.endpoint;

                const removed = await subscription.unsubscribe();

                if (!removed) {
                    throw new Error("Could not remove outdated subscription");
                }

                await supabase
                    .from("push_subscriptions")
                    .delete()
                    .eq("user_id", user.id)
                    .eq("endpoint", oldEndpoint);

                subscription = null;
            }

            setStatus("Registering device");

            if (!subscription) {
                subscription =
                    await registration.pushManager.subscribe({
                        userVisibleOnly: true,
                        applicationServerKey: newKey
                    });
            }

            const { error: dbError } = await supabase
                .from("push_subscriptions")
                .upsert({
                    user_id: user.id,
                    endpoint: subscription.endpoint,
                    subscription: subscription.toJSON(),
                    created_at: new Date().toISOString()
                }, {
                    onConflict: "endpoint"
                });

            if (dbError) throw dbError;

            setStatus("Registered successfully");
            setRegistered(true);

        } catch (err) {
            setRegistered(false);
            setStatus("Registration incomplete");
            setError(err.message || "Unknown error");
        } finally {
            lock.current = false;
            setBusy(false);
        }
    }

    useEffect(() => {
        if (!user) return;

        setRegistered(false);

        if ("Notification" in window) {
            setPermission(Notification.permission);

            if (Notification.permission === "granted") {
                registerDevice();
            }
        } else {
            setPermission("Unsupported");
        }
    }, [user?.id]);

    if (!user || registered) return null;

    return (
        <div className="notification-diagnostic">

            <h3>Push Notifications</h3>

            <div className="notification-status">
                Permission: <strong>{permission}</strong>
            </div>

            <div className="notification-status">
                Service Worker: <strong>{worker}</strong>
            </div>

            <div className="notification-status">
                VAPID Key: <strong>{keyStatus}</strong>
            </div>

            <div className="notification-status">
                Device: <strong>{status}</strong>
            </div>

            {error && (
                <div className="notification-error">
                    {error}
                </div>
            )}

            <button
                type="button"
                disabled={busy}
                onClick={() => registerDevice(true)}
                className="notification-enable"
            >
                {busy
                    ? "Registering..."
                    : permission === "granted"
                        ? "Retry Registration"
                        : "Enable Notifications"}
            </button>

        </div>
    );
}
