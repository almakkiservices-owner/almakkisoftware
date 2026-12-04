export function requestNotificationPermission() {
    if (
        !window.isSecureContext ||
        !("Notification" in window) ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
    ) return;

    if (Notification.permission !== "default") return;

    Notification.requestPermission()
        .then(permission => {
            if (permission === "granted") {
                window.dispatchEvent(
                    new Event("push-permission-granted")
                );
            }
        })
        .catch(console.error);
}
