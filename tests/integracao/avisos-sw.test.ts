import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, test, vi } from "vitest";

test("push antigo abre o álbum e somente um destino local válido abre a foto", async () => {
  const handlers = new Map<string, (event: object) => void>();
  const showNotification = vi.fn();
  const openWindow = vi.fn();
  runInNewContext(readFileSync("public/avisos-sw.js", "utf8"), {
    self: {
      addEventListener: (name: string, handler: (event: object) => void) => handlers.set(name, handler),
      registration: { showNotification },
    },
    clients: { openWindow },
  });
  const waitUntil = vi.fn();
  const casos = [
    [undefined, "/album?familia=1"],
    ["/album?familia=1&foto=13-9", "/album?familia=1&foto=13-9"],
    ["https://example.org/album?familia=1", "/album?familia=1"],
  ];
  for (const [url, destino] of casos) {
    handlers.get("push")!({ data: { json: () => ({ id: 1, texto: "Foto nova", url }) }, waitUntil });
    expect(showNotification).toHaveBeenLastCalledWith("OHANA", expect.objectContaining({ data: { url: destino } }));
    const close = vi.fn();
    handlers.get("notificationclick")!({ notification: { close, data: { url } }, waitUntil });
    expect(close).toHaveBeenCalledOnce();
    expect(openWindow).toHaveBeenLastCalledWith(destino);
  }
});
