import { expect, test } from "vitest";
import { prepararJogos } from "../fixtures/jogos";

test("protege as publicações por viagem e soma um bônus por palpite", async () => {
  const f = await prepararJogos();
  const externa = await prepararJogos();
  try {
    const post = crypto.randomUUID();
    const missao = crypto.randomUUID();
    expect((await f.admin.from("missoes_diarias").insert({
      id: missao, viagem_id: f.viagem, vaga: 1, dia: "2027-01-16", desafio: 116,
    })).error).toBeNull();
    expect((await f.admin.from("feed_posts").insert({
      id: post, viagem_id: f.viagem, autor: f.org.session.user.id, vaga: 1, missao,
    })).error).toBeNull();
    expect((await f.familiar.client.rpc("feed_detalhes_missao", { p_post: post })).data.revelado).toBe(false);
    expect((await externa.org.client.from("feed_posts").select().eq("id", post)).data).toEqual([]);
    expect((await externa.org.client.rpc("feed_detalhes_missao", { p_post: post })).data).toBeNull();
    expect((await f.familiar.client.rpc("feed_palpite", { p_post: post, p_texto: "Uma concha" })).error).toBeNull();
    expect((await f.familiar.client.rpc("feed_detalhes_missao", { p_post: post })).data.revelado).toBe(true);
    const { data: palpite } = await f.org.client.from("feed_comentarios").select("id").eq("post", post).single();
    const premio = { p_comentario: palpite!.id, p_pontos: 3 };
    expect((await f.familiar.client.rpc("feed_premiar_palpite", premio)).error).not.toBeNull();
    expect((await f.org.client.rpc("feed_premiar_palpite", premio)).error).toBeNull();
    expect((await f.org.client.rpc("feed_premiar_palpite", premio)).error).not.toBeNull();
    expect((await f.familiar.client.rpc("pontos_das_missoes")).data["2"]).toBe(3);

    const enquete = crypto.randomUUID();
    expect((await f.org.client.rpc("feed_publicar", {
      p_id: enquete, p_texto: "Qual a cor?", p_foto: null, p_opcoes: ["Azul", "Rosa"],
    })).error).toBeNull();
    expect((await f.familiar.client.rpc("feed_resultado", { p_post: enquete })).data).toEqual({});
    expect((await f.familiar.client.rpc("feed_escolher", { p_post: enquete, p_tipo: "voto", p_valor: 2 })).error).toBeNull();
    expect((await f.familiar.client.rpc("feed_resultado", { p_post: enquete })).data).toEqual({ "2": 1 });
  } finally {
    await Promise.all([f.limpar(), externa.limpar()]);
  }
}, 60000);
