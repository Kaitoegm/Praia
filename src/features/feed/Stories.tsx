import { SeletorFoto } from "./SeletorFoto";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { db, type Pessoa } from "../acesso/client";
import "./stories.css";

type Story = { id: string; vaga: number; arquivo: string; legenda: string; expira_em: string; foto?: string };
const duracao = 6500;

export function Stories({ pessoas, eu }: { pessoas: Pessoa[]; eu: Pessoa }) {
  const [stories, setStories] = useState<Story[]>([]);
  const [vistos, setVistos] = useState<string[]>([]);
  const [ativo, setAtivo] = useState<string>();
  const [compor, setCompor] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const dialogo = useRef<HTMLDialogElement>(null);
  const progresso = useRef<HTMLElement>(null);
  const midiaPronta = useRef(false);
  const pausa = useRef(false);
  const inicioToque = useRef(0);
  const grupos = new Map<number, Story[]>();
  for (const story of stories) {
    const grupo = grupos.get(story.vaga);
    if (grupo) grupo.push(story);
    else grupos.set(story.vaga, [story]);
  }
  const ordem = [...grupos.values()].flat();
  const atual = ordem.find(s => s.id === ativo);
  const autor = pessoas.find(p => p.vaga === atual?.vaga);

  async function carregar() {
    const [{ data, error }, { data: vistas }] = await Promise.all([
      db.from("feed_stories").select("id,vaga,arquivo,legenda,expira_em").order("criado_em").limit(100),
      db.from("feed_story_vistas").select("story").eq("viajante", eu.usuario_id),
    ]);
    if (error || !data) { setErro("Não foi possível carregar os stories."); return; }
    const { data: urls } = data.length ? await db.storage.from("stories-privados").createSignedUrls(data.map(s => s.arquivo), 900) : { data: [] };
    setStories(data.map((s, i) => ({ ...s, foto: urls?.[i]?.signedUrl ?? undefined })));
    setVistos(vistas?.map(v => v.story) ?? []);
  }

  useEffect(() => {
    void carregar();
    const atualizar = () => { if (!document.hidden) void carregar(); };
    const timer = window.setInterval(atualizar, 60000);
    document.addEventListener("visibilitychange", atualizar);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", atualizar); };
  }, [eu.usuario_id]);

  const aberto = Boolean(atual) || compor;
  useEffect(() => {
    const elemento = dialogo.current;
    if (aberto && !elemento?.open) elemento?.showModal();
    if (!aberto && elemento?.open) elemento.close();
  }, [aberto]);

  function navegar(direcao: number) {
    const indice = ordem.findIndex(s => s.id === ativo);
    if (indice === 0 && direcao < 0) return;
    midiaPronta.current = false;
    setAtivo(ordem[indice + direcao]?.id);
  }

  const seguinte = ordem[ordem.findIndex(s => s.id === ativo) + 1]?.id;
  useEffect(() => {
    if (!atual?.id) return;
    pausa.current = false;
    setVistos(anteriores => anteriores.includes(atual.id) ? anteriores : [...anteriores, atual.id]);
    void db.rpc("story_marcar_visto", { p_story: atual.id });
    const movimentoReduzido = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let quadro = 0;
    let decorrido = 0;
    let ultimo = performance.now();
    const animar = (agora: number) => {
      if (midiaPronta.current && !pausa.current && !document.hidden) decorrido += Math.min(agora - ultimo, 100);
      ultimo = agora;
      if (!movimentoReduzido) {
        progresso.current?.style.setProperty("--progresso", String(Math.min(decorrido / duracao, 1)));
      }
      if (decorrido >= duracao) { midiaPronta.current = false; setAtivo(seguinte); }
      else quadro = requestAnimationFrame(animar);
    };
    quadro = requestAnimationFrame(animar);
    return () => cancelAnimationFrame(quadro);
  }, [atual?.id, seguinte]);

  async function publicar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    const foto = dados.get("foto");
    if (!(foto instanceof File) || !foto.size) return;
    const id = crypto.randomUUID();
    setOcupado(true);
    setErro("");
    try {
      const { error } = await db.storage.from("stories-privados").upload(eu.usuario_id + "/" + id, foto);
      if (error) throw error;
      const publicacao = await db.rpc("story_publicar", { p_id: id, p_legenda: dados.get("legenda") });
      if (publicacao.error) throw publicacao.error;
      setCompor(false);
      await carregar();
    } catch {
      setErro("Não foi possível publicar. Escolha uma foto JPEG, PNG ou WebP de até 10 MB.");
    } finally { setOcupado(false); }
  }

  function fechar() { setAtivo(undefined); setCompor(false); }

  return <section className="ohana-stories" aria-label="Stories da família">
    <div className="stories-faixa">
      <button type="button" className="stories-pessoa" onClick={() => { setErro(""); setCompor(true); }}>
        <span className="stories-anel stories-adicionar">{eu.avatar ? <img src={eu.avatar} alt="" /> : eu.nome[0]}<i><Plus size={13} /></i></span>
        <span>Seu story</span>
      </button>
      {[...grupos].map(([vaga, lista]) => {
        const pessoa = pessoas.find(p => p.vaga === vaga);
        const primeiro = lista.find(s => !vistos.includes(s.id)) ?? lista[0];
        return <button type="button" key={vaga} className="stories-pessoa"
          aria-label={"Ver stories de " + pessoa?.nome} onClick={() => { midiaPronta.current = false; setAtivo(primeiro.id); }}>
          <span className="stories-anel" data-visto={lista.every(s => vistos.includes(s.id))}>
            {pessoa?.avatar ? <img src={pessoa.avatar} alt="" /> : pessoa?.nome[0]}
          </span><span>{pessoa?.nome}</span>
        </button>;
      })}
    </div>
    {erro && !compor && <p role="status">{erro}</p>}
    <dialog className={atual ? "stories-dialogo stories-visor" : "stories-dialogo feed-folha"} ref={dialogo}
      aria-label={atual ? "Story de " + autor?.nome : "Publicar story"}
      onCancel={e => { e.preventDefault(); if (!ocupado) fechar(); }}
      onKeyDown={e => { if (atual && e.key === "ArrowLeft") navegar(-1); if (atual && e.key === "ArrowRight") navegar(1); }}>
      {compor && <form className="feed-form" onSubmit={publicar}>
        <header className="feed-folha-topo"><h2>Seu story</h2><button className="feed-botao-icone" type="button" aria-label="Fechar story" disabled={ocupado} onClick={fechar}><X /></button></header>
        <SeletorFoto limite={10} ocupado={ocupado} formato="story" />
        <label>Legenda<input name="legenda" maxLength={180} placeholder="Uma frase sobre esse momento…" disabled={ocupado} /></label>
        {erro && <p className="feed-aviso feed-aviso--erro" role="alert">{erro}</p>}
        <footer className="feed-folha-rodape"><button className="feed-primario" disabled={ocupado}>{ocupado ? "Publicando…" : "Publicar story"}</button></footer>
      </form>}
      {atual && <>
        <div className="stories-barras" aria-hidden="true">{grupos.get(atual.vaga)?.map((s, i, lista) =>
          <span key={s.id}><i ref={s.id === atual.id ? progresso : undefined}
            style={s.id !== atual.id ? { transform: `scaleX(${i < lista.findIndex(x => x.id === atual.id) ? 1 : 0})` } : undefined} /></span>)}</div>
        <header><a href={"/perfil/" + atual.vaga}>{autor?.nome}</a><button type="button" aria-label="Fechar story" onClick={fechar}><X /></button></header>
        {atual.foto ? <img key={atual.id} className="stories-imagem" onLoad={() => { midiaPronta.current = true; }} onError={() => { midiaPronta.current = true; }} src={atual.foto} alt={atual.legenda || "Foto do story"} /> : <p>Foto indisponível.</p>}
        <div className="stories-toque" onPointerDown={() => { pausa.current = true; inicioToque.current = performance.now(); }}
          onClickCapture={e => {
            if (e.detail && inicioToque.current && performance.now() - inicioToque.current > 350) e.stopPropagation();
            inicioToque.current = 0;
          }}
          onPointerUp={() => { pausa.current = false; }} onPointerCancel={() => { pausa.current = false; }}
          onPointerLeave={() => { pausa.current = false; }}>
          <button type="button" aria-label="Story anterior" onClick={() => navegar(-1)}><ChevronLeft /></button>
          <button type="button" aria-label="Próximo story" onClick={() => navegar(1)}><ChevronRight /></button>
        </div>
        {atual.legenda && <p className="stories-legenda">{atual.legenda}</p>}
      </>}
    </dialog>
  </section>;
}
