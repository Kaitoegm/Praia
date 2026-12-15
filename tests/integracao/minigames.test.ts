import { readFile } from "node:fs/promises";
import { Temporal } from "@js-temporal/polyfill";
import { afterAll, beforeAll, expect, test } from "vitest";
import { prepararJogos } from "../fixtures/jogos";

const jogos = [
  [101,"Cena de filme",0,true,true],
  [102,"Castelo impossível",0,false,false],
  [103,"Gigante de bolso",0,false,false],
  [104,"Álbum de família, versão praia",1,false,false],
  [105,"Capa de disco",0,true,false],
  [106,"Objeto com cara",0,true,false],
  [107,"História em três cliques",2,false,false],
  [108,"A mesma pose, do seu jeito",0,false,false],
  [109,"Propaganda de chinelo",0,true,false],
  [116,"Caça ao zoom",1,false,true],
  [117,"Para onde foi o chinelo?",1,false,true],
  [120,"Jornal urgente da praia",0,true,false],
  [121,"Museu de férias",0,true,false],
] as const;
const hoje = Temporal.Now.plainDateISO("America/Sao_Paulo").toString();
let f: Awaited<ReturnType<typeof prepararJogos>>;
let caminhos: string[];

beforeAll(async () => {
  f = await prepararJogos();
  expect((await f.admin.from("viagens").update({inicio:hoje,fim:hoje}).eq("id",f.viagem)).error).toBeNull();
  const bytes = await readFile("public/praia.jpg");
  caminhos = [1,2].map(() => f.org.session.user.id + "/" + crypto.randomUUID());
  for (const caminho of caminhos) {
    expect((await f.admin.storage.from("feed-privado").upload(caminho,bytes,{contentType:"image/jpeg"})).error).toBeNull();
  }
},30000);

afterAll(async () => {
  if (!f) return;
  if (caminhos?.length) await f.admin.storage.from("feed-privado").remove(caminhos);
  await f.limpar();
});

test.each(jogos)("%i · %s valida envio, formato e abertura no feed", async (desafio,titulo,total,texto,palpite) => {
  const id = crypto.randomUUID();
  const org = f.org.client;
  const familiar = f.familiar.client;
  const opcoes = { p_missao:id,p_complemento:texto ? "Complemento de teste" : "",p_fotos:caminhos.slice(0,total) };
  expect((await f.admin.from("missoes_diarias").insert({id,viagem_id:f.viagem,vaga:1,dia:hoje,desafio})).error).toBeNull();
  try {
    expect((await org.rpc("preparar_missao_feed",{...opcoes,p_fotos:total ? [] : [caminhos[0]]})).error).not.toBeNull();
    if (texto) expect((await org.rpc("preparar_missao_feed",{...opcoes,p_complemento:" "})).error).not.toBeNull();
    expect((await org.rpc("preparar_missao_feed",opcoes)).error).toBeNull();
    const envio = {p_usuario:f.org.session.user.id,p_missao:id,p_arquivo:crypto.randomUUID()};
    expect((await f.admin.rpc("concluir_missao_diaria",envio)).data).toBe(envio.p_arquivo);
    expect((await f.admin.rpc("concluir_missao_diaria",{...envio,p_arquivo:crypto.randomUUID()})).data).toBe(envio.p_arquivo);
    const { data: post,error } = await familiar.from("feed_posts").select("id,texto").eq("missao",id).single();
    expect(error).toBeNull();
    expect(post?.texto).toBe(titulo);
    const argumento = {p_post:post!.id};
    const inicial = await familiar.rpc("feed_detalhes_missao",argumento);
    expect(inicial.data.revelado).toBe(!palpite);
    if (palpite) {
      expect(inicial.data.fotos).toBeNull();
      if (total) expect((await familiar.storage.from("feed-privado").createSignedUrl(caminhos[0],10)).error).not.toBeNull();
      expect((await familiar.rpc("feed_palpite",{...argumento,p_texto:"Palpite de teste"})).error).toBeNull();
      const { data: comentarios } = await familiar.from("feed_comentarios").select("id").eq("post",post!.id);
      expect(comentarios).toHaveLength(1);
      expect((await familiar.from("feed_comentarios").delete().eq("id",comentarios![0].id)).error).toBeNull();
      expect((await familiar.rpc("feed_palpite",{...argumento,p_texto:"Outro palpite"})).error).toBeNull();
      expect((await familiar.from("feed_comentarios").select("id").eq("post",post!.id)).data).toEqual([]);
      if (total) expect((await familiar.storage.from("feed-privado").createSignedUrl(caminhos[0],10)).error).toBeNull();
    }
    const final = await familiar.rpc("feed_detalhes_missao",argumento);
    expect(final.data.fotos).toEqual(caminhos.slice(0,total));
    expect(final.data.complemento).toBe(opcoes.p_complemento);
    expect((await org.rpc("pontos_das_missoes")).data).toEqual({"1":5});
  } finally {
    expect((await f.admin.from("missoes_diarias").delete().eq("id",id)).error).toBeNull();
  }
},15000);
