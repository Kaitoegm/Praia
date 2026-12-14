import { Temporal } from "@js-temporal/polyfill";
import { expect, test } from "vitest";
import { prepararJogos } from "../fixtures/jogos";

test("dia da viagem, sorteio, titularidade e crédito único por missão", async () => {
  const f = await prepararJogos();
  const outra = await prepararJogos();
  try {
    const fuso = "America/Sao_Paulo";
    const hoje = Temporal.Now.plainDateISO(fuso);
    const data = hoje.toString();
    const [org, bia] = [f.org.client, f.familiar.client];
    const amanha = hoje.add({ days: 1 }).toString();
    expect((await f.admin.from("viagens").update({ inicio: amanha, fim: amanha }).eq("id", f.viagem)).error).toBeNull();
    expect((await outra.admin.from("viagens").update({ inicio: amanha, fim: amanha }).eq("id", outra.viagem)).error).toBeNull();
    expect((await org.rpc("missao_do_dia")).data).toBeNull();
    const diaAnterior = hoje.subtract({ days: 1 }).toString();
    expect((await f.admin.from("viagens").update({ inicio: diaAnterior, fim: data }).eq("id", f.viagem)).error).toBeNull();

    const rodadaAnterior = await f.admin.from("frases_diarias").insert({
      viagem_id: f.viagem, dia: diaAnterior, ciclo: 1, autor: f.org.session.user.id, nome: "Ana",
    });
    expect(rodadaAnterior.error).toBeNull();
    const [fraseOrg, fraseBia] = await Promise.all([org.rpc("frase_do_dia"), bia.rpc("frase_do_dia")]);
    expect(fraseOrg.error).toBeNull();
    expect(fraseBia.error).toBeNull();
    expect(fraseOrg.data.dia).toBe(data);
    expect(fraseOrg.data.minha_vez).toBe(false);
    expect(fraseBia.data.minha_vez).toBe(true);
    const [autor, leitor] = fraseOrg.data.minha_vez ? [org, bia] : [bia, org];
    expect((await leitor.rpc("publicar_frase_diaria", { frase_dia: data, conteudo: "Outra frase" })).error).toBeTruthy();
    expect((await autor.rpc("publicar_frase_diaria", { frase_dia: diaAnterior, conteudo: "Frase antiga" })).error).toBeTruthy();
    expect((await autor.rpc("publicar_frase_diaria", { frase_dia: data, conteudo: "Maré boa para todo mundo" })).error).toBeNull();
    expect((await leitor.rpc("frase_do_dia")).data.texto).toBe("Maré boa para todo mundo");
    expect((await outra.org.client.rpc("frase_do_dia")).data).toBeNull();

    const missoes = await Promise.all([bia.rpc("missao_do_dia"), bia.rpc("missao_do_dia")]);
    expect(missoes[0].error).toBeNull();
    const id = missoes[0].data.id;
    expect(missoes[1].data.id).toBe(id);
    expect((await f.admin.rpc("concluir_missao_diaria", {
      p_usuario: outra.org.session.user.id, p_missao: id, p_arquivo: crypto.randomUUID(),
    })).error).toBeTruthy();
    const concluidas = await Promise.all([1, 2].map(() => f.admin.rpc("concluir_missao_diaria", {
      p_usuario: f.familiar.session.user.id, p_missao: id, p_arquivo: crypto.randomUUID(),
    })));
    expect(concluidas[0].error).toBeNull();
    expect(concluidas[1].data).toBe(concluidas[0].data);
    expect((await org.rpc("pontos_das_missoes")).data).toEqual({ 2: 5 });
    expect((await outra.org.client.rpc("pontos_das_missoes")).data).toEqual({});

    const retirar = { p_missao: id, p_motivo: "Foto não corresponde à missão" };
    expect((await bia.rpc("retirar_pontos_missao", retirar)).error).toBeTruthy();
    expect((await org.rpc("retirar_pontos_missao", retirar)).error).toBeNull();
    expect((await org.rpc("retirar_pontos_missao", { ...retirar, p_motivo: "Outro motivo" })).error).toBeNull();
    expect((await bia.rpc("pontos_das_missoes")).data).toEqual({});
    expect((await bia.rpc("missao_do_dia")).data).toMatchObject({ concluida: true, pontos: 0 });
    const { data: registro } = await f.admin.from("missoes_diarias").select("arquivo,motivo").eq("id", id).single();
    expect(registro).toEqual({ arquivo: concluidas[0].data, motivo: retirar.p_motivo });
  } finally {
    await Promise.all([f.limpar(), outra.limpar()]);
  }
}, 30000);
