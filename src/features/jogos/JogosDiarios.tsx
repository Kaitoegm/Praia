import { formatos } from "./formatos";
import { Camera, ChevronRight, CircleCheck, Image as IconeFoto, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { db, type Pessoa, type Viagem } from "../acesso/client";
import { apiFotos } from "../album/fotos";
import { diaDaViagem, type FraseDiaria } from "./usarFraseDiaria";
import "./jogos-diarios.css";

type Missao = {
  id: string;
  dia: string;
  titulo: string;
  instrucao: string;
  referencia: string | null;
  concluida: boolean;
  pontos: number;
};
type Registro = {
  id: string;
  vaga: number;
  dia: string;
  titulo: string;
  mini?: string;
  pontos: number;
  motivo: string | null;
  retirada_em: string | null;
  proxima?: string;
};

const formatarDia = (dia: string) => new Date(dia + "T12:00:00Z")
  .toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" });

async function prepararFoto(foto: File, zoom = 1, converter = false) {
  // Mantém a requisição abaixo do limite da hospedagem para fotos de câmera grandes.
  if (zoom === 1 && !converter && foto.size <= 4 * 1024 * 1024) return foto;
  if (foto.size > 15 * 1024 * 1024) throw new Error("Escolha uma foto de até 15 MB.");
  try {
    const imagem = await createImageBitmap(foto);
    try {
      const largura = imagem.width / zoom;
      const altura = imagem.height / zoom;
      const escala = Math.min(1, 1800 / Math.max(largura, altura));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(largura * escala));
      canvas.height = Math.max(1, Math.round(altura * escala));
      const desenho = canvas.getContext("2d", { alpha: false });
      if (!desenho) throw Error();
      desenho.fillStyle = "#fff";
      desenho.fillRect(0, 0, canvas.width, canvas.height);
      desenho.drawImage(imagem, (imagem.width - largura) / 2, (imagem.height - altura) / 2, largura, altura, 0, 0, canvas.width, canvas.height);
      const reduzida = await new Promise<Blob | null>(ok => canvas.toBlob(ok, "image/jpeg", .85));
      if (!reduzida || reduzida.size > 4 * 1024 * 1024) throw Error();
      return reduzida;
    } finally {
      imagem.close();
    }
  } catch {
    throw new Error("Esta foto é grande demais para este aparelho preparar. Escolha uma imagem menor.");
  }
}

export function JogosDiarios({ viagem, eu, pessoas, frase, publicarFrase, usarNoAlbum }: {
  viagem: Viagem;
  eu: Pessoa | undefined;
  pessoas: Pessoa[];
  frase: FraseDiaria | null;
  publicarFrase: (dia: string, texto: string) => Promise<void>;
  usarNoAlbum: (arquivo: File) => void;
}) {
  const [missao, setMissao] = useState<Missao | null>(null);
  const [galeria, setGaleria] = useState<Registro[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [retorno, setRetorno] = useState("");
  const [arquivo, setArquivo] = useState<File>();
  const [enviando, setEnviando] = useState(false);
  const [salvandoFrase, setSalvandoFrase] = useState(false);
  const [diaDaEdicao, setDiaDaEdicao] = useState<string>();
  const [mensagemFrase, setMensagemFrase] = useState("");
  const [mais, setMais] = useState(false);
  const [aberta, setAberta] = useState<Registro>();
  const [imagem, setImagem] = useState("");
  const [erroFoto, setErroFoto] = useState("");
  const [editando, setEditando] = useState(false);
  const [acaoFoto, setAcaoFoto] = useState(false);
  const painel = useRef<HTMLDialogElement>(null);
  const consultaFoto = useRef(0);
  const historicoExpandido = useRef(false);
  const [arquivosExtras, setArquivosExtras] = useState<Record<string, string>>({});
  const versao = useRef(0);
  const atualizando = useRef(false);
  const [dia, setDia] = useState(() => diaDaViagem(viagem.fuso));
  const dentroDaViagem = dia >= viagem.inicio && dia <= viagem.fim;

  const carregar = useCallback(async () => {
    const n = ++versao.current;
    atualizando.current = true;
    const hoje = diaDaViagem(viagem.fuso);
    setDia(hoje);
    if (hoje !== dia) {
      setArquivo(undefined);
      setArquivosExtras({});
    }
    try {
      const [res, fotos] = await Promise.all([
        db.rpc("missao_do_dia"), apiFotos<Registro[]>("?acao=galeria-missoes"),
      ]);
      if (res.error) throw res.error;
      if (n !== versao.current) return;
      setMissao(res.data);
      const manterHistorico = historicoExpandido.current;
      setGaleria(atuais => manterHistorico && fotos.length === 18
        ? [...fotos, ...atuais.filter(a => !fotos.some(b => b.id === a.id))]
        : fotos);
      setErro("");
    } catch {
      if (n === versao.current) setErro("Não foi possível carregar os jogos diários.");
    } finally {
      if (n === versao.current) {
        atualizando.current = false;
        setCarregando(false);
        setMais(false);
      }
    }
  }, [viagem.fuso, dia]);

  useEffect(() => {
    void carregar();
    const atualizar = () => {
      if (!document.hidden && !atualizando.current) void carregar();
    };
    const timer = window.setInterval(atualizar, 20000);
    window.addEventListener("focus", atualizar);
    document.addEventListener("visibilitychange", atualizar);
    return () => {
      versao.current++;
      window.clearInterval(timer);
      window.removeEventListener("focus", atualizar);
      document.removeEventListener("visibilitychange", atualizar);
    };
  }, [carregar]);

  const fotoId = aberta?.id;
  useEffect(() => {
    const modal = painel.current;
    if (!fotoId || !modal) return;
    modal.showModal();
    return () => modal.close();
  }, [fotoId]);

  const nome = (vaga: number) => pessoas.find(p => p.vaga === vaga)?.nome ?? "Participante";
  const proxima = galeria.at(-1)?.proxima;

  async function carregarMais() {
    if (!proxima || mais) return;
    const n = versao.current;
    setMais(true);
    try {
      const lote = await apiFotos<Registro[]>("?" + new URLSearchParams({ acao: "galeria-missoes", antes: proxima }));
      if (n !== versao.current) return;
      historicoExpandido.current = true;
      setGaleria(atuais => [...atuais, ...lote]);
    } catch {
      if (n === versao.current) setRetorno("Não foi possível carregar mais fotos. Tente novamente.");
    } finally {
      setMais(false);
    }
  }

  const [zoomAutomatico, setZoomAutomatico] = useState(false);
  const [parceiros, setParceiros] = useState<string[]>([]);
  useEffect(() => {
    let atual = true;
    setParceiros([]);
    if (missao?.id && formatos[missao.titulo]) void db.rpc("missao_parceiros", { p_missao: missao.id }).then(({data}) => {
      if (atual) setParceiros(data ?? []);
    });
    return () => { atual = false; };
  }, [missao?.id, missao?.titulo]);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!arquivo || !missao || enviando) return;
    if (arquivo.size > 15 * 1024 * 1024) {
      setRetorno("Escolha uma foto de até 15 MB.");
      return;
    }
    const formulario = new FormData(e.currentTarget);
    setEnviando(true);
    setRetorno("");
    try {
      const usarZoom = missao.titulo === "Caça ao zoom" && zoomAutomatico;
      const foto = await prepararFoto(arquivo, usarZoom ? Number(formulario.get("zoom")) : 1);
      if (formatos[missao.titulo]) {
        const caminhos: string[] = [];
        for (const adicional of usarZoom ? [arquivo] : formulario.getAll("complemento-foto")) {
          if (!(adicional instanceof File) || !adicional.size || !eu?.usuario_id) throw Error("Selecione todas as fotos da missão.");
          const caminho = eu.usuario_id + "/" + crypto.randomUUID();
          const imagem = await prepararFoto(adicional, 1, true);
          const { error } = await db.storage.from("feed-privado").upload(caminho, imagem, { contentType: "image/jpeg" });
          if (error) throw error;
          caminhos.push(caminho);
        }
        const { error } = await db.rpc("preparar_missao_feed", {
          p_missao: missao.id, p_complemento: formulario.get("complemento") ?? "", p_fotos: caminhos,
        });
        if (error) throw error;
      }
      await apiFotos(`?acao=enviar-missao&id=${missao.id}`, foto);
      setArquivo(undefined);
      setRetorno("Foto compartilhada em Jogos.");
      historicoExpandido.current = false;
      await carregar();
    } catch (erro) {
      setRetorno(erro instanceof Error ? erro.message : "Não foi possível enviar a foto. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  async function enviarFrase(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!frase?.minha_vez || salvandoFrase) return;
    const texto = String(new FormData(e.currentTarget).get("frase") ?? "").trim();
    if (!texto) { setMensagemFrase("Escreva uma frase para publicar."); return; }
    setSalvandoFrase(true);
    setMensagemFrase("");
    try {
      await publicarFrase(frase.dia, texto);
      setDiaDaEdicao(undefined);
      setMensagemFrase("Frase publicada.");
    } catch {
      setMensagemFrase("Não foi possível publicar a frase. Confira o dia e tente novamente.");
    } finally {
      setSalvandoFrase(false);
    }
  }

  function fecharFoto() {
    consultaFoto.current++;
    setAberta(undefined);
  }

  async function abrir(registro: Registro) {
    const n = ++consultaFoto.current;
    setImagem("");
    setErroFoto("");
    setEditando(false);
    setAberta(registro);
    try {
      const { foto } = await apiFotos<{ foto: string }>(`?acao=foto-missao&id=${registro.id}`);
      if (n === consultaFoto.current) setImagem(foto);
    } catch {
      if (n === consultaFoto.current) setErroFoto("Não foi possível abrir a imagem. Feche e tente novamente.");
    }
  }

  async function retirar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!aberta || eu?.vaga !== 1 || acaoFoto) return;
    const motivo = String(new FormData(e.currentTarget).get("motivo") ?? "").trim();
    if (!motivo) { setErroFoto("Informe o motivo da retirada."); return; }
    setAcaoFoto(true);
    setErroFoto("");
    try {
      const { error } = await db.rpc("retirar_pontos_missao", { p_missao: aberta.id, p_motivo: motivo });
      if (error) throw error;
      const atualizado = { ...aberta, pontos: 0, motivo, retirada_em: new Date().toISOString() };
      setAberta(atual => atual?.id === atualizado.id ? atualizado : atual);
      setGaleria(atuais => atuais.map(registro => registro.id === atualizado.id ? atualizado : registro));
      setEditando(false);
      if (aberta.vaga === eu?.vaga && aberta.dia === dia) setMissao(atual => atual && { ...atual, pontos: 0 });
    } catch {
      setErroFoto("Não foi possível retirar os pontos. Tente novamente.");
    } finally {
      setAcaoFoto(false);
    }
  }

  async function compartilharNoAlbum() {
    if (!imagem || !aberta || aberta.vaga !== eu?.vaga || acaoFoto) return;
    setAcaoFoto(true);
    setErroFoto("");
    const n = consultaFoto.current;
    try {
      const res = await fetch(imagem);
      if (!res.ok) throw Error();
      const bytes = await res.blob();
      if (n === consultaFoto.current) usarNoAlbum(new File([bytes], "foto-da-missao.jpg", { type: "image/jpeg" }));
    } catch {
      setErroFoto("Não foi possível carregar a foto para o álbum. Tente novamente.");
    } finally {
      setAcaoFoto(false);
    }
  }

  return (
    <section className="jogos-diarios">
      <h1>Jogos da família</h1>
      {erro && <p role="alert">{erro} <button onClick={carregar}>Tentar novamente</button></p>}
      <section className="jogos-diarios__missao" aria-labelledby="missao-do-dia">
        <div className="jogos-diarios__titulo">
          <Sparkles size={21} aria-hidden="true" />
          <h2 id="missao-do-dia">Missão do dia</h2>
        </div>
        {carregando && !missao ? <p role="status">Carregando missão…</p> :
          missao && missao.dia === dia && dentroDaViagem ? (
            <>
              <div className="jogos-diarios__resumo">
                <h3>{missao.titulo}</h3>
                <span className="jogos-diarios__pontos">{missao.concluida ? `${missao.pontos} pts` : "+5 pts"}</span>
              </div>
              <p>{missao.instrucao}</p>
              {parceiros.length > 0 && <p>Com {parceiros.join(", ")}</p>}
              {missao.referencia && <img className="jogos-diarios__referencia" src={missao.referencia} alt="Referência visual da missão" />}
              {missao.concluida ? (
                <p className="jogos-diarios__concluida"><CircleCheck size={19} aria-hidden="true" />
                  {missao.pontos ? "Missão concluída · 5 pontos no ranking" : "Missão concluída · pontos retirados"}
                </p>
              ) : (
                <form className="jogos-diarios__envio" onSubmit={enviar} key={missao.id}>
                  <p className="jogos-diarios__fotos-prontas" aria-live="polite">{Number(Boolean(arquivo)) +
                    (missao.titulo === "Caça ao zoom" && zoomAutomatico ? 0 : formatos[missao.titulo]?.fotos?.filter(rotulo => arquivosExtras[rotulo]).length ?? 0)}
                    /{1 + (missao.titulo === "Caça ao zoom" && zoomAutomatico ? 0 : formatos[missao.titulo]?.fotos?.length ?? 0)} fotos selecionadas
                  </p>
                  <label className="jogos-diarios__seletor">
                    <Camera size={18} aria-hidden="true" />
                    <span>{arquivo?.name ?? "Escolher foto"}</span>
                    <input type="file" aria-label="Escolher foto da missão" accept="image/*,.heic,.heif"
                      disabled={enviando} onChange={e => setArquivo(e.currentTarget.files?.[0])} />
                  </label>
                  {missao.titulo === "Caça ao zoom" && <label>
                    <input type="checkbox" checked={zoomAutomatico} onChange={evento => { setZoomAutomatico(evento.currentTarget.checked); setArquivosExtras({}); }} />
                    Usar uma foto e aplicar zoom no centro
                  </label>}
                  {missao.titulo === "Caça ao zoom" && zoomAutomatico && <label>Zoom
                    <select name="zoom"><option value="2">2×</option><option value="3">3×</option><option value="4">4×</option></select>
                  </label>}
                  {!(missao.titulo === "Caça ao zoom" && zoomAutomatico) && formatos[missao.titulo]?.fotos?.map(rotulo => <label className="jogos-diarios__seletor" key={rotulo}>
                    <Camera size={18} aria-hidden="true" /><span>{arquivosExtras[rotulo] ? rotulo + " · " + arquivosExtras[rotulo] : rotulo}</span>
                    <input name="complemento-foto" aria-label={rotulo} type="file" accept="image/*" required disabled={enviando}
                      onChange={e => { const nome = e.currentTarget.files?.[0]?.name ?? ""; setArquivosExtras(extras => ({ ...extras, [rotulo]: nome })); }} />
                  </label>)}
                  {formatos[missao.titulo]?.texto && <label>{formatos[missao.titulo].texto}
                    <input name="complemento" maxLength={500} required disabled={enviando} />
                  </label>}
                  {arquivo && <button className="botao-ohana" disabled={enviando}>{enviando ? "Enviando…" : "Enviar foto e concluir"}</button>}
                </form>
              )}
            </>
          ) : !erro && <p>As missões ficam disponíveis durante a viagem.</p>}
        {retorno && <p role="status">{retorno}</p>}
      </section>
      {frase?.sorteado && frase.dia === dia && <p>{frase.sorteado} escolhe a frase de hoje.</p>}
      {frase?.minha_vez && frase.dia === dia && (
        frase.texto && diaDaEdicao !== frase.dia ? (
          <div className="jogos-diarios__frase-publicada">
            {mensagemFrase && <p role="status">{mensagemFrase}</p>}
            <button className="botao-ohana" type="button" onClick={() => {
              setMensagemFrase("");
              setDiaDaEdicao(frase.dia);
            }}>Editar frase do dia</button>
          </div>
        ) : (
          <form className="jogos-diarios__frase" key={frase.dia} onSubmit={enviarFrase}>
            <h2>Sua vez de escrever a frase do dia</h2>
            <label>Frase do dia
              <textarea name="frase" rows={2} maxLength={100} required defaultValue={frase.texto ?? ""} />
            </label>
            <button className="botao-ohana" disabled={salvandoFrase}>{salvandoFrase ? "Publicando…" : "Publicar frase"}</button>
            {mensagemFrase && <p role="status">{mensagemFrase}</p>}
          </form>
        )
      )}
      <section aria-labelledby="fotos-das-missoes">
        <h2 id="fotos-das-missoes">Fotos das missões</h2>
        {!carregando && !erro && !galeria.length && <p>As fotos enviadas pela família aparecem aqui.</p>}
        <div className="jogos-diarios__galeria">
          {galeria.map(registro => (
            <button className="jogos-diarios__foto" key={registro.id} type="button" onClick={() => void abrir(registro)}>
              <span className="jogos-diarios__miniatura">
                {registro.mini ? <img src={registro.mini} alt="" loading="lazy" decoding="async" /> :
                  <IconeFoto size={24} aria-hidden="true" />}
              </span>
              <span className="jogos-diarios__legenda">
                <strong>{nome(registro.vaga)}</strong>
                <span>{registro.titulo}</span>
                <time dateTime={registro.dia}>{formatarDia(registro.dia)}</time>
                {registro.retirada_em && <span>Pontos retirados</span>}
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          ))}
        </div>
        {proxima && <button className="botao-ohana" type="button" disabled={mais} onClick={carregarMais}>Mais fotos</button>}
      </section>

      {aberta && (
        <dialog className="ampliada jogos-diarios__ampliada" ref={painel} aria-labelledby="foto-da-missao"
          onCancel={e => { e.preventDefault(); fecharFoto(); }}>
          <header>
            <h2 id="foto-da-missao">{aberta.titulo}</h2>
            <button type="button" autoFocus aria-label="Fechar foto da missão" onClick={fecharFoto}>
              <X size={20} aria-hidden="true" />
            </button>
          </header>
          <p>{nome(aberta.vaga)} · {formatarDia(aberta.dia)} · {aberta.pontos} pts</p>
          {imagem ? <img src={imagem} alt={`Foto de ${nome(aberta.vaga)} na missão ${aberta.titulo}`} /> :
            !erroFoto && <p role="status">Carregando foto…</p>}
          <a className="botao-ohana" href={"/feed?missao=" + aberta.id} aria-label="Ver publicação e comentários da missão">Ver comentários no feed</a>
          {aberta.retirada_em && <p><strong>Pontos retirados.</strong> {aberta.motivo}</p>}
          {erroFoto && <p role="alert">{erroFoto}</p>}
          {aberta.vaga === eu?.vaga && imagem && <button className="botao-ohana" type="button"
            disabled={acaoFoto} onClick={compartilharNoAlbum}>Usar foto no álbum</button>}
          {aberta.pontos > 0 && eu?.vaga === 1 && (
            editando ? (
              <form onSubmit={retirar}>
                <label>Motivo da retirada<input name="motivo" maxLength={160} required /></label>
                <button className="botao-ohana" disabled={acaoFoto}>Confirmar retirada de 5 pontos</button>
                <button type="button" onClick={() => setEditando(false)} disabled={acaoFoto}>Cancelar</button>
              </form>
            ) : <button className="jogos-diarios__retirar" type="button" onClick={() => setEditando(true)}>Retirar pontos</button>
          )}
        </dialog>
      )}
    </section>
  );
}
