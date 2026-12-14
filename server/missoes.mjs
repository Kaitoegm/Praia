import { randomUUID } from "node:crypto";
import { limite, processar } from "./imagens.mjs";

const acoes = new Set(["galeria-missoes", "foto-missao", "enviar-missao"]);
export const acaoDeMissao = acao => acoes.has(acao);

const erro = (status, message) => Object.assign(new Error(message), { status });
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export async function fotosDeMissoes({ db, autor, req, url, enviar, lerBytes }) {
  const acao = url.searchParams.get("acao");
  if (req.method !== (acao === "enviar-missao" ? "POST" : "GET"))
    throw erro(405, "Método inválido.");

  const { data: membro, error } = await db.from("participantes")
    .select("viagem_id,vaga").eq("usuario_id", autor).maybeSingle();
  if (error) throw error;
  if (!membro) throw erro(403, "Acesso indisponível.");
  const bucket = db.storage.from("missoes-privadas");
  const caminho = (arquivo, mini = false) =>
    `${membro.viagem_id}/${arquivo}/${mini ? "mini" : "foto"}.jpg`;
  if (acao === "galeria-missoes") {
    const cursor = url.searchParams.get("antes");
    const selecionar = db.from("missoes_diarias")
      .select("id,vaga,dia,arquivo,enviada_em,retirada_em,motivo,catalogo_missoes(titulo)")
      .eq("viagem_id", membro.viagem_id).not("arquivo", "is", null)
      .order("enviada_em", { ascending: false }).order("id", { ascending: false }).limit(19);
    if (cursor) {
      const [instante, id] = cursor.split("|");
      if (!/^\d{4}-\d{2}-\d{2}T\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|\+00:00)$/.test(instante) || !uuid.test(id))
        throw erro(400, "Página inválida.");
      selecionar.or(`enviada_em.lt.${instante},and(enviada_em.eq.${instante},id.lt.${id})`);
    }
    const { data, error } = await selecionar;
    if (error) throw error;
    if (!data.length) return enviar(200, []);
    const lote = data.slice(0, 18);
    const batch = await bucket.createSignedUrls(lote.map(m => caminho(m.arquivo, true)), 900);
    if (batch.error) throw batch.error;
    const minis = new Map(batch.data.map(item => [item.path, item.signedUrl]));
    return enviar(200, lote.map((m, i) => ({
      id: m.id, vaga: m.vaga, dia: m.dia, titulo: m.catalogo_missoes.titulo,
      mini: minis.get(caminho(m.arquivo, true)),
      pontos: m.retirada_em ? 0 : 5, motivo: m.motivo, retirada_em: m.retirada_em,
      proxima: i === 17 && data.length === 19 ? `${m.enviada_em}|${m.id}` : undefined,
    })));
  }

  const id = url.searchParams.get("id");
  if (!uuid.test(id ?? "")) throw erro(400, "Missão inválida.");
  let selecionar = db.from("missoes_diarias").select("arquivo").eq("id", id).eq("viagem_id", membro.viagem_id);
  if (acao === "enviar-missao") selecionar = selecionar.eq("vaga", membro.vaga);
  const missao = await selecionar.maybeSingle();
  if (missao.error) throw missao.error;
  if (!missao.data) throw erro(404, "Missão indisponível.");

  const atual = missao.data.arquivo;
  if (acao === "foto-missao") {
    if (!atual) throw erro(404, "Foto indisponível.");
    const { data, error } = await bucket.createSignedUrl(caminho(atual), 900);
    if (error) throw error;
    return enviar(200, { foto: data.signedUrl });
  }
  if (atual) return enviar(200, { ok: true });

  const bytes = await lerBytes(limite);
  let foto;
  try {
    foto = await processar(bytes);
  } catch {
    throw erro(422, "Escolha uma imagem JPEG, PNG, WebP ou HEIC de até 15 MB.");
  }
  const tentativa = randomUUID();
  const paths = [caminho(tentativa), caminho(tentativa, true)];
  const gravacoes = await Promise.allSettled([foto.imagem, foto.miniatura].map((bytes, i) =>
    bucket.upload(paths[i], bytes, { contentType: "image/jpeg", upsert: false })));
  if (gravacoes.some(r => r.status === "rejected" || r.value.error)) {
    await bucket.remove(paths);
    throw erro(503, "Não foi possível guardar a foto. Tente novamente.");
  }
  const r = await db.rpc("concluir_missao_diaria", { p_usuario: autor, p_missao: id, p_arquivo: tentativa });
  if (r.error) {
    // A resposta pode se perder depois da confirmação. Confira antes de apagar.
    const confirmacao = await db.from("missoes_diarias").select("arquivo").eq("id", id).maybeSingle();
    if (!confirmacao.error && confirmacao.data?.arquivo !== tentativa) await bucket.remove(paths);
    if (!confirmacao.data?.arquivo) throw erro(409, "Não foi possível confirmar a missão. Atualize e tente novamente.");
  } else if (r.data !== tentativa) await bucket.remove(paths);
  return enviar(200, { ok: true });
}
