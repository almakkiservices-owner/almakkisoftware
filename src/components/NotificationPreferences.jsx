import { useEffect, useState } from "react";
import { supabase } from "../config/supabase";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";

export default function NotificationPreferences() {
    const { user } = useAuth();
    const [enabled, setEnabled] = useState(false);
    const [endpoint, setEndpoint] = useState("");
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let active = true;

        async function load() {
            if (!user || !("serviceWorker" in navigator)) return;

            const registration =
                await navigator.serviceWorker.getRegistration();

            const subscription =
                await registration?.pushManager.getSubscription();

            if (!subscription || !active) return;

            const { data, error } = await supabase
                .from("push_subscriptions")
                .select("show_previews")
                .eq("user_id", user.id)
                .eq("endpoint", subscription.endpoint)
                .maybeSingle();

            if (!error && data && active) {
                setEndpoint(subscription.endpoint);
                setEnabled(data.show_previews);
            }
        }

        load().catch(console.error);

        return () => {
            active = false;
        };
    }, [user?.id]);

    async function changePreference(value) {
        setBusy(true);

        try {
            const { error } = await supabase
                .from("push_subscriptions")
                .update({ show_previews: value })
                .eq("user_id", user.id)
                .eq("endpoint", endpoint)
                .select("id")
                .single();

            if (error) throw error;

            setEnabled(value);
            toast.success("Notification preference saved");

        } catch {
            toast.error("Unable to save preference");
        } finally {
            setBusy(false);
        }
    }

    if (!endpoint) return null;

    return (
        <section className="notification-preferences">
            <h3>Notification Settings</h3>

            <label>
                <input
                    type="checkbox"
                    checked={enabled}
                    disabled={busy}
                    onChange={e =>
                        changePreference(e.target.checked)
                    }
                />

                Show message previews
            </label>

            <p>
                Display sender names and message text
                in notifications, including on your
                lock screen depending on device settings.
            </p>
        </section>
    );
}
