import { useEffect } from "react";
import { supabase } from "../config/supabase";
import { useAuth } from "../context/AuthContext";

function convertKey(key) {
    const padding = "=".repeat((4 - key.length % 4) % 4);
    const base64 = (key + padding)
        .replace(/-/g, "+")
        .replace(/_/g, "/");

    return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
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
                const key = import.meta.env.VITE_VAPID_PUBLIC_KEY;

                if (!key) throw new Error("VAPID key missing");

                const registration =
                    await navigator.serviceWorker.ready;

                if (cancelled) return;

                let subscription =
                    await registration.pushManager.getSubscription();

                if (!subscription) {
                    subscription =
                        await registration.pushManager.subscribe({
                            userVisibleOnly: true,
                            applicationServerKey: convertKey(key)
                        });
                }

                if (cancelled) return;

                const { error } = await supabase
                    .from("push_subscriptions")
                    .upsert({
                        user_id: user.id,
                        endpoint: subscription.endpoint,
                        subscription: subscription.toJSON()
                    }, {
                        onConflict: "endpoint"
                    });

                if (error) throw error;

                console.log("Push device registered");

            } catch (error) {
                console.error("Push registration failed:", error.message);
            } finally {
                busy = false;
            }
        }

        async function requestPermission() {
            if (Notification.permission === "default") {
                try {
                    await Notification.requestPermission();
                } catch (error) {
                    console.error(error.message);
                }
            }

            await registerDevice();
        }

        registerDevice();

        if (Notification.permission === "default") {
            document.addEventListener(
                "click",
                requestPermission,
                { once: true }
            );
        }

        window.addEventListener(
            "push-permission-granted",
            registerDevice
        );

        return () => {
            cancelled = true;

            document.removeEventListener(
                "click",
                requestPermission
            );

            window.removeEventListener(
                "push-permission-granted",
                registerDevice
            );
        };

    }, [user?.id]);

    return null;
}
