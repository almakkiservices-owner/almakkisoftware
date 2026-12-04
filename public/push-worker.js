self.addEventListener("push", event => {
    let data = {};

    try {
        data = event.data?.json() || {};
    } catch {
        data = {};
    }

    event.waitUntil(
        self.registration.showNotification(
            data.title || "Al Makki",
            {
                body: data.body || "You have a new update.",
                icon: "/icon-192.png",
                badge: "/favicon-32x32.png",
                data: { url: "/" }
            }
        )
    );
});

self.addEventListener("notificationclick", event => {
    event.notification.close();

    event.waitUntil(
        self.clients.matchAll({
            type: "window",
            includeUncontrolled: true
        }).then(clients => {
            for (const client of clients) {
                if (new URL(client.url).origin === self.location.origin) {
                    return client.focus();
                }
            }

            return self.clients.openWindow("/");
        })
    );
});
