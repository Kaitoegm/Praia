import artes from "../src/features/album/paginas.json" with { type: "json" };
import { createClient } from "@supabase/supabase-js";
import { localSettings } from "../scripts/supabase-local.mjs";
import { limite, processar } from "./imagens.mjs";
import { assinaturaValida, entregar, vapid } from "./avisos.mjs";
import { acaoDeMissao, fotosDeMissoes } from "./missoes.mjs";

let client;
export function banco() {
  if (!client) {
    if (process.env.NODE_ENV === "production" &&
        (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)) {
      throw new Error("Configuração do Supabase incompleta.");
    }
    const env =
      process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
        ? {
            API_URL: process.env.SUPABASE_URL,
            SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
          }
        : localSettings();
    client = createClient(env.API_URL, env.SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}
const bucket = () => banco().storage.from("album-privado");
const caminhos = (id) => [id + "/foto.jpg", id + "/mini.jpg"];
export async function dados(req, max) {
  const partes = [];
  let total = 0;
  for await (const parte of req) {
    total += parte.length;
    if (total > max) throw falha(413, "Selecione uma foto de até 15 MB.");
    partes.push(parte);
  }
  return Buffer.concat(partes);
}
function falha(status, message) {
  return Object.assign(new Error(message), { status });
}
async function assinar(path) {
  const { data, error } = await bucket().createSignedUrl(path, 900);
  if (error) throw error;
  return data.signedUrl;
}
let limpeza;
async function limpar() {
  const tabela = banco().from("tentativas_foto");
  const expira = new Date(Date.now() - 86400000).toISOString();
  await tabela
    .update({ descartada: true })
    .eq("confirmada", false)
    .eq("descartada", false)
    .lt("criada_em", expira);
  const { data } = await tabela
    .select("id")
    .eq("descartada", true)
    .eq("limpa", false)
    .limit(32);
  for (const t of data ?? []) {
    const r = await bucket().remove(caminhos(t.id));
    if (!r.error) await tabela.update({ limpa: true }).eq("id", t.id);
  }
}
export function iniciarLimpeza(iniciarBanco=false) {
  if(iniciarBanco)banco()
  const push = setInterval(() => {
    if (client) void entregar(client).catch(() => {});
  }, 12000);
  push.unref();
  const timer = setInterval(() => {
    if (client && !limpeza)
      limpeza = limpar()
        .catch(() => {})
        .finally(() => {
          limpeza = null;
        });
  }, 60000);
  timer.unref();
  return () => {
    clearInterval(timer);
    clearInterval(push);
  };
}
export async function fotos(req, res) {
  const enviar = (status, body) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(body));
  };
  try {
    const url = new URL(req.url, "http://localhost");
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) throw falha(401, "Entre na viagem novamente.");
    const db = banco(),
      auth = await db.auth.getUser(token);
    if (auth.error || !auth.data.user) throw falha(401, "Sessão expirada.");
    const autor_id = auth.data.user.id;
    if (acaoDeMissao(url.searchParams.get("acao")))
      return await fotosDeMissoes({ db, autor: autor_id, req, url, enviar, lerBytes: max => dados(req, max) });
    if (url.searchParams.get("acao") === "push") {
      const membro = await db
        .from("participantes")
        .select("vaga")
        .eq("usuario_id", autor_id)
        .single();
      if (membro.error) throw falha(403, "Acesso indisponível.");
      if (req.method === "GET")
        return enviar(200, { chave: vapid().publicKey });
      const s = JSON.parse((await dados(req, 8192)).toString());
      if (!assinaturaValida(s)) throw falha(400, "Aparelho incompatível.");
      const r = await db
        .from("aparelhos_push")
        .upsert({ endpoint: s.endpoint, usuario_id: autor_id, assinatura: s });
      if (r.error) throw r.error;
      return enviar(200, { ok: true });
    }
    if (req.method === "GET") {
      const p = await db
        .from("participantes")
        .select("viagem_id,vaga")
        .eq("usuario_id", autor_id)
        .single();
      if (p.error) throw falha(403, "Acesso indisponível.");
      if (url.searchParams.get("acao") === "capitulos-familia") {
        const { data, error } = await db.from("atribuicoes_cor")
          .select("vaga,cores!inner(nome,amostra),participantes!inner(nome)")
          .eq("viagem_id", p.data.viagem_id)
          .not("revelada_em", "is", null)
          .order("cor_id");
        if (error) throw error;
        return enviar(200, data.map(capitulo => ({
          vaga: capitulo.vaga,
          cor: capitulo.cores.nome,
          amostra: capitulo.cores.amostra,
          nome: capitulo.participantes.nome,
        })));
      }
      if (url.searchParams.get("acao") === "miniaturas-avisos") {
        const ids = [...new Set((url.searchParams.get("ids") ?? "").split(",").map(Number))];
        if (ids.length > 50 || ids.some(id => !Number.isSafeInteger(id) || id < 1))
          throw falha(400, "Avisos inválidos.");
        const viagem = p.data.viagem_id;
        const [avisos, fotosAtuais] = await Promise.all([
          db.from("avisos_album").select("id,arquivo,vaga,posicao")
            .eq("viagem_id", viagem).in("id", ids).not("arquivo", "is", null),
          db.from("vagas_foto").select("arquivo,vaga,posicao")
            .eq("viagem_id", viagem).not("arquivo", "is", null),
        ]);
        if (avisos.error) throw avisos.error;
        if (fotosAtuais.error) throw fotosAtuais.error;
        const arquivos = new Map(fotosAtuais.data.map(foto => [`${foto.vaga}-${foto.posicao}`, foto.arquivo]));
        const porCaminho = new Map(avisos.data
          .filter(aviso => arquivos.get(`${aviso.vaga}-${aviso.posicao}`) === aviso.arquivo)
          .map(aviso => [caminhos(aviso.arquivo)[1], aviso.id]));
        if (!porCaminho.size) return enviar(200, []);
        const batch = await bucket().createSignedUrls([...porCaminho.keys()], 900);
        if (batch.error) throw batch.error;
        return enviar(200, batch.data
          .filter(item => !item.error && item.signedUrl && porCaminho.has(item.path))
          .map(item => ({ id: porCaminho.get(item.path), mini: item.signedUrl })));
      }
      const familia = url.searchParams.get("colecao") === "familia";
      const r = familia
        ? await db.rpc("fotos_familia", { viagem: p.data.viagem_id })
        : await db.from("vagas_foto")
            .select("vaga,posicao,versao,arquivo,legenda")
            .eq("viagem_id", p.data.viagem_id).eq("vaga", p.data.vaga)
            .order("posicao");
      if (r.error) throw r.error;
      const paths = r.data
        .filter((v) => v.arquivo)
        .flatMap((v) => caminhos(v.arquivo));
      const signed = new Map();
      if (paths.length) {
        const batch = await bucket().createSignedUrls(paths, 900);
        if (batch.error) throw batch.error;
        for (const item of batch.data) {
          if (item.error) throw Error(item.error);
          signed.set(item.path, item.signedUrl);
        }
      }
      return enviar(
        200,
        await Promise.all(
          r.data.map(async (v) => {
            const [foto, mini] = v.arquivo
              ? caminhos(v.arquivo).map((path) => signed.get(path))
              : [null, null];
            return {
              vaga: v.vaga,
              posicao: v.posicao,
              versao: v.versao,
              legenda: v.legenda,
              cor: v.cor,
              amostra: v.amostra,
              foto,
              mini,
            };
          }),
        ),
      );
    }
    if (req.method !== "POST") throw falha(405, "Método inválido.");
    const acao = url.searchParams.get("acao");
    if (acao === "visualizar") {
      const membro = await db.from("participantes").select("vaga").eq("usuario_id", autor_id).single();
      if (membro.error) throw falha(403, "Acesso indisponível.");
      const bytes = await dados(req, limite);
      try {
        const { imagem } = await processar(bytes);
        return enviar(200, { imagem: "data:image/jpeg;base64," + imagem.toString("base64") });
      } catch { throw falha(422, "Não foi possível abrir a imagem."); }
    }
    const pos = Number(url.searchParams.get("posicao")),
      esperada = Number(url.searchParams.get("versao"));
    const tentativa = url.searchParams.get("tentativa");
    if (
      !Number.isInteger(pos) ||
      pos < 1 ||
      pos > 9 ||
      !url.searchParams.has("versao") ||
      !Number.isInteger(esperada) ||
      esperada < 0 ||
      !["preparar", "confirmar", "remover"].includes(acao)
    )
      throw falha(400, "Dados da vaga inválidos.");
    const operar = async (operacao, texto = null) => {
      const { data, error } = await db.rpc("operar_foto", {
        autor_id,
        operacao,
        pos,
        esperada,
        tentativa,
        texto,
      });
      if (error)
        throw falha(409, "A vaga mudou ou está indisponível. Reabra a foto.");
      return data;
    };
    if (acao === "preparar") {
      if (Number(req.headers["content-length"]) > limite)
        throw falha(413, "Selecione uma foto de até 15 MB.");
      const bytes = await dados(req, limite);
      const state = await operar("iniciar");
      if (!state.pronta) {
        const atribuicao = await db.from("atribuicoes_cor")
          .select("cores(nome),participantes!inner(usuario_id)").eq("participantes.usuario_id", autor_id).maybeSingle();
        if (atribuicao.error) throw atribuicao.error;
        const moldura = artes[atribuicao.data?.cores?.nome]?.quadros[pos-1];
        let img;
        try {
          const valor = (nome, padrao) => Number(url.searchParams.get(nome) ?? padrao);
          const corte = {x:valor("x", .5), y:valor("y", .5), zoom:valor("zoom", 1)};
          if (![corte.x, corte.y].every(n => n >= 0 && n <= 1) || !(corte.zoom >= 1 && corte.zoom <= 4))
            throw Error("Enquadramento inválido.");
          img = await processar(bytes, moldura, corte);
        } catch {
          throw falha(
            422,
            "Não foi possível ler esta imagem. Escolha uma versão JPEG, PNG ou WebP.",
          );
        }
        const paths = caminhos(tentativa);
        for (const [i, body] of [img.imagem, img.miniatura].entries()) {
          const r = await bucket().upload(paths[i], body, {
            contentType: "image/jpeg",
            upsert: false,
          });
          if (
            r.error &&
            String(r.error.statusCode) !== "409" &&
            r.error.error !== "Duplicate" &&
            !/already exists/i.test(r.error.message)
          )
            throw r.error;
        }
        await operar("preparar");
      }
      return enviar(200, { preview: await assinar(caminhos(tentativa)[0]) });
    }
    if (acao === "confirmar") {
      const { legenda } = JSON.parse((await dados(req, 8192)).toString());
      if (typeof legenda !== "string" || legenda.length > 500)
        throw falha(400, "Use uma legenda de até 500 caracteres.");
      await operar("confirmar", legenda.trim());
      await entregar(db).catch(() => console.error("Entrega adiada para a fila de avisos."));
    } else await operar("remover");
    enviar(200, { ok: true });
  } catch (e) {
    enviar(e.status ?? 503, {
      message: e.status
        ? e.message
        : "Não foi possível concluir. Tente novamente.",
    });
  }
}
