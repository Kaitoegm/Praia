import { expect, test } from "@playwright/test";
import { prepararJogos } from "../fixtures/jogos";

test("central mantém leitura por aviso e abre a foto sem recarregar", async ({ page }) => {
  const f = await prepararJogos();
  try {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(({ key, session }) => {
      Object.defineProperty(Notification, "permission", { get: () => "default" });
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(session));
    }, { key: f.storageKey, session: f.org.session });
    let falha = false;
    const aviso = (id: number, autor: string, posicao: number) => ({
      id, autor, vaga: 1, posicao, criado_em: "2027-01-16T03:00:00Z", arquivo: "foto-" + id,
    });
    const avisos = [aviso(2, "Bia", 2), aviso(1, "Ana", 1)];
    await page.route("**/rest/v1/avisos_album?*", route => {
      if (falha) return route.fulfill({ status: 503, json: {} });
      const params = new URL(route.request().url()).searchParams;
      const cursor = Number(params.get("id")?.slice(3) ?? 0);
      const ordem = params.get("order") === "id.asc" ? 1 : -1;
      const limite = Number(params.get("limit"));
      return route.fulfill({
        json: avisos.filter(a => a.id > cursor)
          .sort((a, b) => ordem * (a.id - b.id))
          .slice(0, limite),
      });
    });
    await page.goto("http://127.0.0.1:4174/agenda");
    const documento = await page.evaluate(() => performance.timeOrigin);
    const sino = page.getByRole("button", { name: "Notificações", exact: true });
    await sino.click();
    const painel = page.getByRole("dialog", { name: "Notificações" });
    await expect(painel.locator("li")).toHaveCount(2);
    await expect(painel).toHaveJSProperty("open", true);
    await expect(painel.locator("time").first()).toBeVisible();
    await expect(painel.getByRole("button", { name: "Ativar no aparelho" })).toHaveText("Ativar");
    expect(await painel.evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(320);
    await page.keyboard.press("Escape");
    await expect(painel).toBeHidden();
    await expect(sino).toBeFocused();
    await sino.click();
    await painel.getByRole("link", { name: /Bia adicionou/ }).click();
    await expect(page).toHaveURL(/\/album\?familia=1&foto=1-2$/);
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(documento);

    await page.setViewportSize({ width: 390, height: 800 });
    falha = true;
    await sino.click();
    await expect(painel.getByText("Não foi possível atualizar os avisos.")).toBeVisible();
    await expect(painel.getByRole("heading", { name: "Histórico" })).toBeVisible();
    await expect(painel.getByRole("link", { name: /Ana adicionou/ })).toBeVisible();
    falha = false;
    await painel.getByRole("button", { name: "Tentar novamente" }).click();
    await expect(painel.getByText("Não foi possível atualizar os avisos.")).toBeHidden();
    await painel.getByRole("button", { name: "Marcar tudo como lido" }).click();
    await expect(painel.getByRole("heading", { name: "Não lidos" })).toHaveCount(0);
    await page.keyboard.press("Escape");
    avisos.unshift(aviso(3, "Caio", 3));
    await sino.click();
    await expect(painel.getByRole("heading", { name: "Não lidos" })).toBeVisible();
    await expect(painel.locator("li")).toHaveCount(3);
    await page.reload();
    await sino.click();
    await expect(painel.getByRole("button", { name: "Marcar tudo como lido" })).toBeVisible();
    await expect(painel.locator("li")).toHaveCount(3);
    await page.keyboard.press("Escape");
    for (let id = 4; id <= 55; id++) avisos.unshift(aviso(id, "Foto " + id, 1));
    await sino.click();
    await expect(painel.getByRole("link", { name: /Foto 55 adicionou/ })).toBeVisible();
    await expect(painel.locator("li")).toHaveCount(50);
    await expect(painel.getByRole("link", { name: /Foto 6 adicionou/ })).toHaveCount(1);
    await painel.getByRole("button", { name: "Marcar tudo como lido" }).click();
    await page.evaluate(({ key, session }) => localStorage.setItem(key, JSON.stringify(session)),
      { key: f.storageKey, session: f.familiar.session });
    await page.reload();
    await sino.click();
    await expect(painel.getByRole("heading", { name: "Não lidos" })).toBeVisible();
    await expect(painel.getByRole("heading", { name: "Histórico" })).toHaveCount(0);
  } finally {
    await f.limpar();
  }
});
