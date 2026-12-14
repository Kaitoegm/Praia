import { expect, test } from "@playwright/test";
import { Temporal } from "@js-temporal/polyfill";
import { readFile } from "node:fs/promises";
import { prepararJogos } from "../fixtures/jogos";

test("família vê a frase e a foto da missão, e o ranking registra crédito e retirada", async ({ browser, request }) => {
  test.setTimeout(100000);
  const f = await prepararJogos();
  const outra = await prepararJogos();
  const contextos = [];
  const base = "http://127.0.0.1:4174";
  try {
    const hoje = Temporal.Now.plainDateISO("America/Sao_Paulo").toString();
    expect((await f.admin.from("viagens").update({ inicio: hoje, fim: hoje }).eq("id", f.viagem)).error).toBeNull();
    const fraseOrg = await f.org.client.rpc("frase_do_dia");
    expect(fraseOrg.error).toBeNull();
    const entrar = async (cred: typeof f.org, width: number) => {
      const ctx = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
      contextos.push(ctx);
      await ctx.addInitScript(({ key, session }) => localStorage.setItem(key, JSON.stringify(session)),
        { key: f.storageKey, session: cred.session });
      const p = await ctx.newPage();
      await p.goto(base + "/agenda");
      const roleta = p.getByRole("dialog", { name: "Roleta da frase do dia" });
      await expect(roleta).toContainText(fraseOrg.data.sorteado + " escolhe a frase de hoje.");
      await roleta.getByRole("button", { name: "Continuar" }).click();
      await p.getByRole("link", { name: "Jogos", exact: true }).click();
      await expect(roleta).toHaveCount(0);
      await expect(p.getByRole("heading", { name: "Missão do dia" })).toBeVisible();
      return p;
    };
    const org = await entrar(f.org, 320);
    const bia = await entrar(f.familiar, 390);
    const autor = fraseOrg.data.minha_vez ? org : bia;
    const leitor = autor === org ? bia : org;
    await autor.getByLabel("Frase do dia", { exact: true }).fill("O melhor da praia é estar junto.");
    await autor.getByRole("button", { name: "Publicar frase" }).click();
    await expect(autor.locator(".ohana-cabecalho__frase")).toContainText("O melhor da praia é estar junto.");
    await leitor.reload();
    await expect(leitor.locator(".ohana-cabecalho__frase")).toContainText(autor === org ? "Ana" : "Bia");

    await bia.getByLabel("Escolher foto da missão").setInputFiles("public/praia.jpg");
    await bia.getByRole("button", { name: "Enviar foto e concluir" }).click();
    await expect(bia.getByText("Missão concluída · 5 pontos no ranking")).toBeVisible();
    const registro = await f.familiar.client.rpc("missao_do_dia");
    const headers = { Authorization: "Bearer " + f.familiar.session.access_token };
    const repeticao = await request.post(base + "/api/fotos?acao=enviar-missao&id=" + registro.data.id, {
      headers, data: await readFile("public/praia.jpg"),
    });
    expect(repeticao.ok()).toBe(true);
    const externo = await request.get(base + "/api/fotos?acao=foto-missao&id=" + registro.data.id, {
      headers: { Authorization: "Bearer " + outra.org.session.access_token },
    });
    expect(externo.status()).toBe(404);

    await bia.getByRole("button", { name: "Ranking", exact: true }).click();
    await expect(bia.getByRole("listitem").filter({ hasText: "Bia · Você" })).toContainText("5 pts");
    await bia.goBack();
    await expect(bia.getByRole("heading", { name: "Fotos das missões" })).toBeVisible();
    await bia.goForward();
    await expect(bia.getByRole("heading", { name: "Ranking dos jogos" })).toBeVisible();

    await org.reload();
    const fotoDaBia = org.locator(".jogos-diarios__foto").filter({ hasText: "Bia" });
    await expect(fotoDaBia).toHaveCount(1);
    await expect.poll(() => fotoDaBia.locator("img").evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    for (const width of [320, 390, 430]) {
      await org.setViewportSize({ width, height: 800 });
      await expect.poll(() => org.evaluate(() => document.querySelector("main")!.scrollWidth)).toBe(width);
    }
    await org.setViewportSize({ width: 390, height: 800 });
    await fotoDaBia.scrollIntoViewIfNeeded();
    await org.screenshot({ path: test.info().outputPath("jogos-390.png"), animations: "disabled" });
    await fotoDaBia.click();
    const painel = org.getByRole("dialog");
    await expect.poll(() => painel.locator("img").evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    expect(await painel.locator("img").evaluate(img =>
      Math.abs(img.clientWidth / img.clientHeight - img.naturalWidth / img.naturalHeight),
    )).toBeLessThan(.02);
    await org.screenshot({ path: test.info().outputPath("foto-da-missao-390.png"), animations: "disabled" });
    await painel.getByRole("button", { name: "Retirar pontos" }).click();
    await painel.getByLabel("Motivo da retirada").fill("Foto não corresponde à missão");
    await painel.getByRole("button", { name: "Confirmar retirada de 5 pontos" }).click();
    await expect(painel.getByText("Pontos retirados.")).toBeVisible();
    await painel.getByRole("button", { name: "Fechar foto da missão" }).click();
    await expect(fotoDaBia).toBeVisible();
    await org.getByRole("button", { name: "Ranking", exact: true }).click();
    await expect(org.getByRole("listitem").filter({ hasText: "Bia" })).toContainText("0 pts");

    await bia.getByRole("button", { name: "Jogos", exact: true }).click();
    await bia.locator(".jogos-diarios__foto").filter({ hasText: "Bia" }).click();
    await bia.getByRole("button", { name: "Usar foto no álbum" }).click();
    await expect(bia.getByText("Escolha uma moldura para a foto da missão.")).toBeVisible();
    await bia.getByRole("button", { name: "Abrir foto 1 de 9" }).click();
    await expect(bia.getByRole("heading", { name: "Foto 1 de 9" })).toBeVisible();
    await expect(bia.getByRole("img", { name: "Prévia da foto selecionada" })).toBeVisible();
    await bia.getByRole("button", { name: "Enviar foto", exact: true }).click();
    await expect(bia.getByText("1 de 9 fotos enviadas")).toBeVisible();
  } finally {
    for (const ctx of contextos) await ctx.close();
    const arquivos = await f.admin.storage.from("missoes-privadas").list(f.viagem);
    const paths = (arquivos.data ?? []).flatMap(foto => ["mini.jpg", "foto.jpg"].map(nome => `${f.viagem}/${foto.name}/${nome}`));
    if (paths.length) await f.admin.storage.from("missoes-privadas").remove(paths);
    await Promise.all([f.limpar(), outra.limpar()]);
  }
});
