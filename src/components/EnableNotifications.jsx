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

function keysMatch(oldKey, newKey) {
    if (!oldKey) return false;

    const oldBytes = new Uint8Array(oldKey);

    return oldBytes.length === newKey.length &&
        oldBytes.every((value, index) => value === newKey[index]);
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

                const registration =
                    await navigator.serviceWorker.ready;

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
                    const oldEndpoint = subscription.endpoint;

                    await subscription.unsubscribe();

                    const { error: deleteError } = await supabase
                        .from("push_subscriptions")
                        .delete()
                        .eq("user_id", user.id)
                        .eq("endpoint", oldEndpoint);

                    if (deleteError) {
                        console.warn("Old subscription cleanup failed");
                    }

                    subscription = null;

                    console.log("Old push subscription removed");
                }

                if (cancelled) return;

                if (!subscription) {
                    subscription =
                        await registration.pushManager.subscribe({
                            userVisibleOnly: true,
                            applicationServerKey: newKey
                        });

                    console.log("New push subscription created");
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

                console.log("Push device registered successfully");

            } catch (error) {
                console.error(
                    "Push registration failed:",
                    error.message
                );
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
