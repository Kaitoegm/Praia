import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { prepararJogos } from "../fixtures/jogos";

test("stories ficam na viagem, registram a vista uma vez e vencem em 24 horas", async () => {
  const f = await prepararJogos();
  const externa = await prepararJogos();
  const id = crypto.randomUUID();
  const arquivo = f.org.session.user.id + "/" + id;
  try {
    const foto = await readFile("public/praia.jpg");
    expect((await f.org.client.storage.from("stories-privados").upload(arquivo, foto, { contentType: "image/jpeg" })).error).toBeNull();
    expect((await f.org.client.rpc("story_publicar", { p_id: id, p_legenda: "Teste de story" })).error).toBeNull();
    const { data: story } = await f.familiar.client.from("feed_stories").select("criado_em,expira_em").eq("id", id).single();
    expect(Date.parse(story!.expira_em)-Date.parse(story!.criado_em)).toBe(86_400_000);
    expect((await f.familiar.client.storage.from("stories-privados").createSignedUrl(arquivo, 10)).error).toBeNull();
    expect((await externa.familiar.client.storage.from("stories-privados").createSignedUrl(arquivo, 10)).error).not.toBeNull();
    for (let i = 0; i < 2; i++) expect((await f.familiar.client.rpc("story_marcar_visto", {p_story:id})).error).toBeNull();
    expect((await f.org.client.from("feed_story_vistas").select("story").eq("story", id)).data).toHaveLength(1);
    expect((await f.admin.from("feed_stories").update({expira_em:new Date(Date.now()-1000).toISOString()}).eq("id",id)).error).toBeNull();
    expect((await f.familiar.client.from("feed_stories").select("id").eq("id",id)).data).toEqual([]);
    expect((await f.familiar.client.storage.from("stories-privados").createSignedUrl(arquivo, 10)).error).not.toBeNull();
  } finally {
    await f.admin.storage.from("stories-privados").remove([arquivo]);
    await Promise.all([f.limpar(), externa.limpar()]);
  }
},60000);
