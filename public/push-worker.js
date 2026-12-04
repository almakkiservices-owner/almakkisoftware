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
                icon: "/logo.png?v=2",
                badge: "/favicon-32x32.png",

                vibrate: [200, 100, 200],
                silent: false,

                tag: data.tag || crypto.randomUUID(),
                renotify: Boolean(data.tag),

                timestamp: Date.now(),

                data: {
                    url: data.url || "/"
                }
            }
        )
    );
});

self.addEventListener("notificationclick", event => {
    event.notification.close();

    let url = new URL(
        event.notification.data?.url || "/",
        self.location.origin
    );

    if (url.origin !== self.location.origin) {
        url = new URL("/", self.location.origin);
    }

    event.waitUntil(
        self.clients.matchAll({
            type: "window",
            includeUncontrolled: true
        }).then(async clients => {
            for (const client of clients) {
                if (
                    new URL(client.url).origin ===
                    self.location.origin
                ) {
                    await client.navigate(url.href);
                    return client.focus();
                }
            }

            return self.clients.openWindow(url.href);
        })
    );
});

