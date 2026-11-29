const albumDaFamilia = "/album?familia=1";

function destinoSeguro(url) {
  return typeof url === "string" && /^\/album\?familia=1&foto=(?:[1-9]|1[0-3])-[1-9]$/.test(url)
    ? url
    : albumDaFamilia;
}

self.addEventListener("push", (event) => {
  let aviso;
  try { aviso = event.data?.json(); }
  catch { return; }
  if (!aviso || typeof aviso.texto !== "string") return;
  event.waitUntil(self.registration.showNotification("OHANA", {
    body: aviso.texto,
    icon: "/ohana-192.png",
    tag: "foto-" + aviso.id,
    data: { url: destinoSeguro(aviso.url) },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow(destinoSeguro(event.notification.data?.url)));
});
