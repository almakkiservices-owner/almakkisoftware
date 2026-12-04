import { useEffect } from "react";
import { supabase } from "../config/supabase";
import { useAuth } from "../context/AuthContext";

function convertKey(key) {
    const padding = "=".repeat((4 - key.length % 4) % 4);

    return Uint8Array.from(
        atob((key + padding)
            .replace(/-/g, "+")
            .replace(/_/g, "/")),
        c => c.charCodeAt(0)
    );
}

function keysMatch(oldKey, newKey) {
    if (!oldKey) return false;

    const bytes = new Uint8Array(oldKey);

    return bytes.length === newKey.length &&
        bytes.every((value, index) => value === newKey[index]);
}

export default function EnableNotifications() {
    const { user } = useAuth();

    useEffect(() => {
        if (!user) return;

        if (
            !window.isSecureContext ||
            !("Notification" in window) ||
            !("serviceWorker" in navigator) ||
            !("PushManager" in window)
        ) return;

        let cancelled = false;
        let busy = false;

        async function registerDevice() {
            if (
                cancelled ||
                busy ||
                Notification.permission !== "granted"
            ) return;

            busy = true;

            try {
                const key = (
                    import.meta.env.VITE_VAPID_PUBLIC_KEY || ""
                ).trim();

                if (!/^[A-Za-z0-9_-]{87}$/.test(key)) {
                    throw new Error("Invalid VAPID public key");
                }

                const newKey = convertKey(key);

                const registration = await Promise.race([
                    navigator.serviceWorker.ready,
                    new Promise((_, reject) =>
                        setTimeout(() => reject(
                            new Error("Service worker timeout")
                        ), 15000)
                    )
                ]);

                if (cancelled) return;

                let subscription =
                    await registration.pushManager.getSubscription();

                if (
                    subscription &&
                    !keysMatch(
                        subscription.options.applicationServerKey,
                        newKey
                    )
                ) {
                    const endpoint = subscription.endpoint;

                    if (!await subscription.unsubscribe()) {
                        throw new Error("Subscription renewal failed");
                    }

                    await supabase
                        .from("push_subscriptions")
                        .delete()
                        .eq("user_id", user.id)
                        .eq("endpoint", endpoint);

                    subscription = null;
                }

                if (cancelled) return;

                if (!subscription) {
                    subscription =
                        await registration.pushManager.subscribe({
                            userVisibleOnly: true,
                            applicationServerKey: newKey
                        });
                }

                if (cancelled) return;

                const { error } = await supabase
                    .from("push_subscriptions")
                    .upsert({
                        user_id: user.id,
                        endpoint: subscription.endpoint,
                        subscription: subscription.toJSON(),
                        created_at: new Date().toISOString()
                    }, {
                        onConflict: "endpoint"
                    });

                if (error) throw error;

                console.log("Push registration successful");

            } catch (error) {
                console.error(
                    "Push registration failed:",
                    error.name,
                    error.message
                );
            } finally {
                busy = false;
            }
        }

        async function requestPermission() {
            try {
                if (Notification.permission === "default") {
                    await Notification.requestPermission();
                }

                await registerDevice();

            } catch (error) {
                console.error("Notification permission error");
            }
        }

        function retryWhenVisible() {
            if (document.visibilityState === "visible") {
                registerDevice();
            }
        }

        registerDevice();

        if (Notification.permission === "default") {
            document.addEventListener(
                "click",
                requestPermission,
                { once: true }
            );
        }

        window.addEventListener("online", registerDevice);

        window.addEventListener(
            "push-permission-granted",
            registerDevice
        );

        document.addEventListener(
            "visibilitychange",
            retryWhenVisible
        );

        return () => {
            cancelled = true;

            document.removeEventListener(
                "click",
                requestPermission
            );

            window.removeEventListener("online", registerDevice);

            window.removeEventListener(
                "push-permission-granted",
                registerDevice
            );

            document.removeEventListener(
                "visibilitychange",
                retryWhenVisible
            );
        };

    }, [user?.id]);

    return null;
}
