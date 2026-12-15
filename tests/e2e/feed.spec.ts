import { expect, test } from "@playwright/test";
import { prepararJogos } from "../fixtures/jogos";

test("família vota, comenta e abre o perfil pelo feed no celular", async ({ browser }) => {
  test.setTimeout(100000);
  const f = await prepararJogos();
  const contexto = await browser.newContext({ viewport: { width: 320, height: 800 }, isMobile: true, hasTouch: true });
  try {
    const post = crypto.randomUUID();
    expect((await f.org.client.rpc("feed_publicar", {
      p_id: post, p_texto: "Qual cor combina com a praia?", p_foto: null, p_opcoes: ["Azul", "Coral"],
    })).error).toBeNull();
    await contexto.addInitScript(({chave, sessao}) => localStorage.setItem(chave, JSON.stringify(sessao)),
      { chave: f.storageKey, sessao: f.familiar.session });
    const pagina = await contexto.newPage();
    await pagina.goto("http://127.0.0.1:4174/feed/" + post);
    await pagina.getByRole("button", {name:"Coral",exact:true}).click();
    await expect(pagina.getByRole("button", {name:"Coral · 1"})).toBeVisible();
    await pagina.getByRole("button", {name:"Comentários",exact:true}).click();
    await pagina.getByRole("textbox", {name:"Comentário"}).fill("Cor de pôr do sol");
    await pagina.getByRole("button", {name:"Enviar comentário",exact:true}).click();
    await expect(pagina.getByText("Cor de pôr do sol")).toBeVisible();
    await pagina.getByRole("link", {name:"Ana",exact:true}).click();
    await expect(pagina.getByRole("heading", {name:"Ana"})).toBeVisible();
    await expect.poll(() => pagina.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  } finally {
    await contexto.close();
    await f.limpar();
  }
});
