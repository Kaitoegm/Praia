import { DadosViajante } from "../acesso/DadosViajante";
import { CriarPublicacao, type TipoPublicacao } from "./CriarPublicacao";
import { Avatar, CabecalhoPublicacao, RodapePublicacao } from "./PostCard";
import { Stories } from "./Stories";
import { formatos } from "../jogos/formatos";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type MouseEvent as MouseEventReact } from "react";
import { Camera, ChartNoAxesColumn, ChevronRight, Image, LoaderCircle, Send, Trash2 } from "lucide-react";
import { db, type Pessoa } from "../acesso/client";
import { apiFotos } from "../album/fotos";
import "./feed.css";

type Post = { id: string; vaga: number; autor: string; texto: string; foto: string | null; missao: string | null; opcoes: string[] | null; criado_em: string };
type Comentario = { id: string; autor: string; texto: string; palpite: boolean };
const tamanho = 12;
type RetornoFeed = { id: string; topo: number; comentarios: boolean; quantidade: number };
const retornos = new Map<string, RetornoFeed>();

export function Feed({ pessoas, eu, vaga, postId, abrirCompor = 0 }: { pessoas: Pessoa[]; eu: Pessoa; vaga?: number; postId?: string; abrirCompor?: number }) {
  const consultaAtual = useRef(0);
  const [posts, setPosts] = useState<Post[]>([]);
  const [estado, setEstado] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [mais, setMais] = useState(false);
  const [compor, setCompor] = useState(false);
  const ultimoSinalCompor = useRef(abrirCompor);
  useEffect(() => {
    if (abrirCompor > ultimoSinalCompor.current) {
      ultimoSinalCompor.current = abrirCompor;
      setMensagem("");
      setCompor(true);
    }
  }, [abrirCompor]);
  const [retornoInicial] = useState<RetornoFeed | undefined>(() => {
    const local = retornos.get(eu.usuario_id ?? "");
    if (local) return local;
    try { return JSON.parse(sessionStorage.getItem("ohana-volta-feed:" + eu.usuario_id) ?? "null") ?? undefined; }
    catch { return undefined; }
  });
  const volta = useRef(retornoInicial);
  const missaoId = new URLSearchParams(location.search).get("missao");
  const perfil = pessoas.find(p => p.vaga === vaga && p.usuario_id);

  async function carregar(continuar = false) {
    const sequencia = ++consultaAtual.current;
    setCarregando(true);
    setEstado("");
    let consulta = db.from("feed_posts").select("*").order("criado_em", { ascending: false }).order("id", { ascending: false }).limit((!continuar && !vaga && !postId && !missaoId ? Math.max(tamanho, volta.current?.quantidade ?? 0) : tamanho) + 1);
    if (vaga !== undefined) {
      const { data } = await db.from("feed_coautores").select("post").eq("vaga", vaga);
      const ids = data?.map(item => item.post) ?? [];
      consulta = consulta.is("opcoes", null);
      consulta = ids.length ? consulta.or(`vaga.eq.${vaga},id.in.(${ids.join(",")})`) : consulta.eq("vaga", vaga);
    }
    if (postId) consulta = consulta.eq("id", postId);
    if (missaoId) consulta = consulta.eq("missao", missaoId);
    const ultimo = continuar ? posts.at(-1) : undefined;
    if (ultimo) consulta = consulta.or(`criado_em.lt.${ultimo.criado_em},and(criado_em.eq.${ultimo.criado_em},id.lt.${ultimo.id})`);
    const { data, error } = await consulta;
    if (sequencia !== consultaAtual.current) return;
    if (error) setEstado("Não foi possível carregar as publicações.");
    else {
      const lote = !continuar && !vaga && !postId && !missaoId ? Math.max(tamanho, volta.current?.quantidade ?? 0) : tamanho;
      setPosts(atuais => continuar
        ? [...new Map([...atuais, ...data.slice(0, lote)].map(post => [post.id, post])).values()]
        : data.slice(0, lote));
      setMais(data.length > lote);
    }
    setCarregando(false);
  }

  useEffect(() => {
    void carregar();
    return () => { consultaAtual.current++; };
  }, [vaga, postId, missaoId, pessoas]);

  const feedPrincipal = vaga === undefined && !postId && !missaoId;
  useEffect(() => {
    const salvo = volta.current;
    if (!feedPrincipal || carregando || !salvo || !posts.some(post => post.id === salvo.id)) return;
    const quadro = requestAnimationFrame(() => {
      const cartao = document.getElementById("post-" + salvo.id);
      if (cartao) window.scrollBy(0, cartao.getBoundingClientRect().top - salvo.topo);
      retornos.delete(eu.usuario_id ?? "");
      try { sessionStorage.removeItem("ohana-volta-feed:" + eu.usuario_id); } catch {}
      volta.current = undefined;
    });
    return () => cancelAnimationFrame(quadro);
  }, [posts, carregando, feedPrincipal, eu.usuario_id]);

  async function publicar(tipo: TipoPublicacao, form: FormData) {
    const id = crypto.randomUUID();
    const foto = form.get("foto");
    const caminho = tipo === "foto" ? eu.usuario_id + "/" + id : null;
    if (caminho) {
      if (!(foto instanceof File) || !foto.size) throw Error("Escolha uma foto.");
      const { error } = await db.storage.from("feed-privado").upload(caminho, foto);
      if (error) throw Error(error.message);
    }
    const { error } = await db.rpc("feed_publicar", {
      p_id: id, p_texto: form.get("texto"), p_foto: caminho,
      p_opcoes: tipo === "enquete" ? form.getAll("opcao").map(String).map(o => o.trim()).filter(Boolean) : null,
    });
    if (error) throw Error(error.message);
    setCompor(false);
    await carregar();
    setMensagem(tipo === "foto" ? "Foto publicada no feed." : "Enquete publicada no feed.");
  }

  if (vaga !== undefined && !perfil) return <p>Viajante indisponível.</p>;
  return <section className="ohana-feed">
    {perfil || postId || missaoId ? <header className="feed-topo">
      {perfil && <Avatar pessoa={perfil} />}
      <div className="perfil-viajante__identidade">
        <h1>{perfil?.nome ?? "Publicação"}</h1>
        {perfil && <DadosViajante vaga={perfil.vaga} />}
      </div>
    </header> : <>
      <h1 className="feed-titulo-visualmente-oculto">Feed da família</h1>
      <Stories pessoas={pessoas} eu={eu} />
      <a className="feed-missao-linha" href="/jogos">
        <Camera size={22} strokeWidth={1.7} aria-hidden="true" />
        <span>Missões de hoje</span>
        <ChevronRight size={20} strokeWidth={1.7} aria-hidden="true" />
      </a>
    </>}
    {compor && <CriarPublicacao fechar={() => setCompor(false)} publicar={publicar} />}
    {mensagem && <p className="feed-aviso" role="status">{mensagem}</p>}
    {estado && <p className="feed-aviso feed-aviso--erro" role="alert">{estado} <button onClick={() => void carregar()}>Tentar novamente</button></p>}
    {carregando && !posts.length && <p className="feed-aviso" role="status"><LoaderCircle className="feed-girando" size={16} /> Carregando publicações…</p>}
    {!carregando && !posts.length && !estado && <div className="feed-vazio"><Image size={24} aria-hidden="true" /><p>{postId || missaoId ? "Publicação indisponível." : perfil ? "Este viajante ainda não publicou fotos." : "Ainda não há publicações."}</p></div>}
    <div className={perfil ? "feed-grade" : "feed-lista"}>
      {posts.map(post => <Cartao key={post.id} post={post} pessoas={pessoas} eu={eu} mini={Boolean(perfil)} comentariosIniciais={feedPrincipal && volta.current?.id === post.id && volta.current.comentarios} aoAbrir={feedPrincipal ? (topo, comentarios) => {
        retornos.set(eu.usuario_id ?? "", { id: post.id, topo, comentarios, quantidade: posts.length });
        try { sessionStorage.setItem("ohana-volta-feed:" + eu.usuario_id, JSON.stringify(retornos.get(eu.usuario_id ?? ""))); } catch {}
      } : undefined} remover={() => setPosts(lista => lista.filter(p => p.id !== post.id))} />)}
    </div>
    {mais && <button disabled={carregando} onClick={() => void carregar(true)}>Ver mais</button>}
  </section>;
}

function Cartao({ post, pessoas, eu, mini, remover, comentariosIniciais, aoAbrir }: {
  post: Post; pessoas: Pessoa[]; eu: Pessoa; mini: boolean; remover: () => void;
  comentariosIniciais?: boolean; aoAbrir?: (topo: number, comentarios: boolean) => void;
}) {
  const [detalhes, setDetalhes] = useState<{ instrucao: string; complemento: string | null; revelado: boolean }>();
  const [confirmarGrupo, setConfirmarGrupo] = useState(false);
  const [comparacao, setComparacao] = useState<string[]>([]);
  const [extras, setExtras] = useState<string[]>([]);
  const [adivinhar, setAdivinhar] = useState(false);
  const [imagem, setImagem] = useState<string>();
  const [aberto, setAberto] = useState(Boolean(comentariosIniciais));
  const [carregandoComentarios, setCarregandoComentarios] = useState(false);
  const [erroComentarios, setErroComentarios] = useState(false);
  const [comentarios, setComentarios] = useState<Comentario[]>([]);
  const [totalComentarios, setTotalComentarios] = useState(0);
  const [bonusComentarios, setBonusComentarios] = useState<Record<string, number>>({});
  const [reacoesPost, setReacoesPost] = useState<{ autor: string; valor: number }[]>([]);
  const [voto, setVoto] = useState<number>();
  const [resultado, setResultado] = useState<Record<number, number>>({});
  const [estado, setEstado] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [mostrarCurtir, setMostrarCurtir] = useState(false);
  const [proporcaoFoto, setProporcaoFoto] = useState<number>();
  const ultimoToqueDuplo = useRef(0);
  const temporizadorCurtir = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => { if (temporizadorCurtir.current) clearTimeout(temporizadorCurtir.current); }, []);
  const pessoa = pessoas.find(p => p.vaga === post.vaga);

  async function resultados() {
    const { data } = await db.rpc("feed_resultado", { p_post: post.id });
    setResultado(data ?? {});
  }

  async function carregarDetalhes() {
    const { data, error } = await db.rpc("feed_detalhes_missao", { p_post: post.id });
    if (error || !data) return;
    setDetalhes(data);
    if (data.fotos?.length) {
      const { data: imagens } = await db.storage.from("feed-privado").createSignedUrls(data.fotos, 900);
      setExtras(imagens?.flatMap(f => f.signedUrl ? [f.signedUrl] : []) ?? []);
    }
  }

  useEffect(() => {
    if (!mini) {
      if (comentariosIniciais) void lerComentarios();
      void lerReacoes();
      void db.from("feed_comentarios").select("id", { count: "exact", head: true }).eq("post", post.id)
        .then(({count}) => setTotalComentarios(count ?? 0));
    }
    if (post.missao && !mini) {
      void carregarDetalhes();
      void db.rpc("feed_pode_confirmar", { p_post: post.id }).then(({ data }) => setConfirmarGrupo(data === true));
    }
    if (post.missao) void apiFotos<{ foto: string }>("?acao=foto-missao&id=" + post.missao).then(d => setImagem(d.foto)).catch(() => setEstado("Foto indisponível."));
    if (post.foto) void db.storage.from("feed-privado").createSignedUrl(post.foto, 900).then(({data}) => setImagem(data?.signedUrl));
    if (post.opcoes && !mini) {
      void db.from("feed_escolhas").select("valor").eq("post", post.id).eq("tipo", "voto").maybeSingle().then(({data}) => setVoto(data?.valor));
      void resultados();
      void db.from("feed_comparacoes").select("primeira,segunda").eq("enquete", post.id).maybeSingle().then(async ({data}) => {
        if (!data) return;
        try {
          const imagens = await Promise.all([data.primeira, data.segunda].map(id => apiFotos<{foto: string}>("?acao=foto-missao&id=" + id)));
          setComparacao(imagens.map(img => img.foto));
        } catch { setEstado("Uma foto da comparação está indisponível."); }
      });
    }
  }, [post.id, mini]);

  async function lerReacoes() {
    const { data } = await db.from("feed_escolhas").select("autor,valor").eq("post", post.id).eq("tipo", "reacao");
    if (data) setReacoesPost(data);
  }

  async function lerComentarios() {
    setCarregandoComentarios(true);
    setErroComentarios(false);
    const [{ data, error }, bonusRes] = await Promise.all([
      db.from("feed_comentarios").select("id,autor,texto,palpite").eq("post", post.id).order("criado_em", { ascending: false }).order("id", { ascending: false }).limit(100),
      db.rpc("feed_bonus_do_post", { p_post: post.id }),
    ]);
    setCarregandoComentarios(false);
    if (!bonusRes.error && bonusRes.data) setBonusComentarios(bonusRes.data);
    if (error) setErroComentarios(true);
    else { setComentarios([...data].reverse()); setTotalComentarios(data.length); }
  }

  async function escolher(tipo: "voto" | "reacao", valor: number) {
    setOcupado(true);
    const { error } = await db.rpc("feed_escolher", { p_post: post.id, p_tipo: tipo, p_valor: valor });
    if (error) setEstado(error.message);
    else if (tipo === "voto") {
      setVoto(valor);
      await resultados();
    } else {
      await lerReacoes();
      setEstado("Reação enviada.");
    }
    setOcupado(false);
  }

  function aoTocarDuasVezes(evento: MouseEventReact<HTMLElement>) {
    if (evento.target instanceof Element && evento.target.closest("button,a,input,textarea,select,label,summary,details,form,.feed-comentarios")) return;
    const agora = Date.now();
    if (agora - ultimoToqueDuplo.current > 300) { ultimoToqueDuplo.current = agora; return; }
    ultimoToqueDuplo.current = 0;
    if (temporizadorCurtir.current) clearTimeout(temporizadorCurtir.current);
    setMostrarCurtir(true);
    temporizadorCurtir.current = setTimeout(() => setMostrarCurtir(false), 750);
    if (!ocupado && !reacoesPost.some(item => item.autor === eu.usuario_id && item.valor === 3)) void escolher("reacao", 3);
  }

  async function comentar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = evento.currentTarget;
    const texto = new FormData(form).get("comentario");
    if (ocupado || typeof texto !== "string" || !texto.trim()) return;
    setOcupado(true);
    const { error } = await db.from("feed_comentarios").insert({ post: post.id, texto: texto.trim() });
    if (error) setEstado("Não foi possível enviar o comentário.");
    else { form.reset(); await lerComentarios(); form.querySelector("input")?.focus({ preventScroll: true }); }
    setOcupado(false);
  }

  async function apagarPublicacao() {
    if (!window.confirm("Apagar esta publicação permanentemente?")) return;
    setOcupado(true);
    setEstado("");
    const { error } = await db.from("feed_posts").delete().eq("id", post.id).select("id").single();
    if (error) {
      setEstado("Não foi possível apagar a publicação.");
      setOcupado(false);
      return;
    }
    if (post.foto) {
      await db.storage.from("feed-privado").remove([post.foto]).catch(() => {});
    }
    remover();
  }

  const podeApagar = post.autor === eu.usuario_id || eu.vaga === 1;
  async function compartilharPost() {
    const url = new URL("/feed/" + post.id, location.origin).href;
    try {
      if (navigator.share) await navigator.share({ title: "Publicação no OHANA", url });
      else { await navigator.clipboard.writeText(url); setEstado("Link copiado."); }
    } catch (erro) {
      if (!(erro instanceof DOMException && erro.name === "AbortError")) setEstado("Não foi possível compartilhar.");
    }
  }
  async function ocultarPost() {
    const { error } = await db.from("feed_posts").update({ oculto: true }).eq("id", post.id);
    if (error) setEstado("Não foi possível ocultar.");
    else remover();
  }
  if (mini) return <a href={"/feed/" + post.id} aria-label={post.texto || "Abrir foto"}>{imagem ? <img src={imagem} alt="" loading="lazy" /> : post.texto}</a>;
  const totalVotos = Object.values(resultado).reduce((total, quantidade) => total + quantidade, 0);
  const restanteMs = Date.parse(post.criado_em) + 86400000 - Date.now();
  const encerrou = restanteMs <= 0;
  const textoPrazo = encerrou
    ? "Encerrada"
    : restanteMs >= 3600000
      ? `${Math.ceil(restanteMs / 3600000)}h restantes`
      : `${Math.max(1, Math.ceil(restanteMs / 60000))} min restantes`;
  const participaDaComparacao = comparacao.length > 0
    && Boolean(post.opcoes?.includes(eu.nome))
    && pessoas.filter(p => p.nome === eu.nome).length === 1;
  return <article id={"post-" + post.id} className="feed-cartao" onClick={aoTocarDuasVezes} onClickCapture={evento => {
    if (evento.target instanceof Element && evento.target.closest("a[href^='/feed/'],a[href^='/perfil/']"))
      aoAbrir?.(evento.currentTarget.getBoundingClientRect().top, aberto);
  }}>
    <CabecalhoPublicacao
      pessoa={pessoa}
      vaga={post.vaga}
      ocupado={ocupado}
      compartilhar={() => void compartilharPost()}
      ocultar={eu.vaga === 1 ? () => void ocultarPost() : undefined}
      apagar={podeApagar ? () => void apagarPublicacao() : undefined}
    />
    {detalhes && (
      <p className="feed-desafio-texto">
        {!detalhes.revelado && <span className="feed-desafio-selo">Desafio de palpite · responda para revelar</span>}
        <strong>{post.texto}</strong><br />{detalhes.instrucao}
      </p>
    )}
    {(post.foto || post.missao) && !(post.texto === "Álbum de família, versão praia" && extras.length) && <div className="feed-foto" data-missao={Boolean(post.missao)} style={proporcaoFoto ? { aspectRatio: String(proporcaoFoto) } : undefined}>{imagem && <><img src={imagem} alt={post.texto || "Foto da viagem"} loading="lazy" onLoad={evento => setProporcaoFoto(Math.min(1.91, Math.max(0.8, evento.currentTarget.naturalWidth / evento.currentTarget.naturalHeight)))} />{mostrarCurtir && <span className="feed-curtir-coracao" aria-hidden="true">❤️</span>}</>}</div>}
    {!detalhes && post.opcoes && post.texto && (
      <p className="feed-legenda-enquete">
        <ChartNoAxesColumn size={18} aria-hidden="true" />
        <span>{comparacao.length > 0 ? "Duelo de poses · " : ""}{post.texto}</span>
        <small className="feed-prazo-enquete" data-encerrada={encerrou}>{textoPrazo}</small>
      </p>
    )}
    {extras.length > 0 && <div className="feed-comparacao">
      {post.texto === "Álbum de família, versão praia" && imagem && <a href={imagem} target="_blank" rel="noreferrer"><img src={imagem} alt="Recriação na praia" /></a>}
      {extras.map((src, i) => <a href={src} key={src} target="_blank" rel="noreferrer"><img src={src} alt={formatos[post.texto]?.fotos?.[i] ?? "Foto complementar"} loading="lazy" /></a>)}
    </div>}
    {confirmarGrupo && <button type="button" disabled={ocupado} onClick={async () => {
      setOcupado(true);
      const { error } = await db.rpc("feed_confirmar_grupo", { p_post: post.id });
      if (!error) setConfirmarGrupo(false);
      setEstado(error?.message ?? "Participação confirmada · 5 pontos");
      setOcupado(false);
    }}>Confirme que você participou</button>}
    {detalhes?.complemento && <p>{detalhes.complemento}</p>}
    {detalhes && !detalhes.revelado && <button onClick={() => setAdivinhar(!adivinhar)}>{formatos[post.texto]?.palpite ?? "Dar palpite"}</button>}
    {adivinhar && !detalhes?.revelado && <form className="feed-interacao-form" onSubmit={async evento => {
      evento.preventDefault();
      setOcupado(true);
      const { error } = await db.rpc("feed_palpite", { p_post: post.id, p_texto: new FormData(evento.currentTarget).get("palpite") });
      if (error) setEstado(error.message);
      else { await carregarDetalhes(); setAberto(true); await lerComentarios(); }
      setOcupado(false);
    }}><input name="palpite" aria-label="Seu palpite" placeholder="Escreva seu palpite" maxLength={500} required /><button className="feed-primario" disabled={ocupado}>Enviar e revelar</button></form>}
    {comparacao.length > 0 && <div className="feed-comparacao">{comparacao.map((src, i) =>
      <a key={src} href={src} target="_blank" rel="noreferrer"><img src={src} alt={post.opcoes?.[i] ?? "Versão da pose"} /></a>
    )}</div>}
    {post.opcoes && <div className="feed-opcoes">
      {participaDaComparacao && <p className="feed-aviso">Você participa desta comparação — só os outros viajantes votam.</p>}
      {post.opcoes.map((opcao, i) => <button type="button" key={opcao} disabled={encerrou || ocupado || participaDaComparacao} aria-pressed={voto === i + 1} style={{"--porcentagem": (totalVotos ? Math.round((resultado[i + 1] ?? 0) * 100 / totalVotos) : 0) + "%"} as CSSProperties} onClick={() => void escolher("voto", i + 1)}>
        {opcao}{(voto || encerrou) && <span className="feed-opcao-resultado"> · {resultado[i + 1] ?? 0}</span>}
      </button>)}
    </div>}
    <RodapePublicacao
      reacao={reacoesPost.find(item => item.autor === eu.usuario_id)?.valor}
      reacoes={reacoesPost}
      pessoas={pessoas}
      criadoEm={post.criado_em}
      comentarios={totalComentarios} aberto={aberto} ocupado={ocupado}
      reagir={valor => void escolher("reacao", valor)}
      abrirComentarios={() => { setAberto(!aberto); if (!aberto) void lerComentarios(); }}
      compartilhar={() => void compartilharPost()}>
      {!detalhes && !post.opcoes && post.texto && <p className="feed-legenda"><a href={"/perfil/" + post.vaga}>{pessoa?.nome}</a> {post.texto}</p>}
    </RodapePublicacao>
    {aberto && <div className="feed-comentarios">
      {carregandoComentarios && !comentarios.length && <p role="status">Carregando comentários…</p>}
      {erroComentarios && <p role="alert">Comentários indisponíveis. <button type="button" onClick={lerComentarios}>Tentar novamente</button></p>}
      {!comentarios.length && !carregandoComentarios && !erroComentarios && <p className="feed-aviso">Seja a primeira pessoa a comentar.</p>}
      {comentarios.map(c => <div key={c.id}><div className="feed-comentario">
        <Avatar pessoa={pessoas.find(p => p.usuario_id === c.autor)} />
        <p><strong>{pessoas.find(p => p.usuario_id === c.autor)?.nome}</strong>{c.texto}</p>
        {(c.autor === eu.usuario_id || eu.vaga === 1) && <button type="button" className="feed-botao-icone" aria-label="Apagar comentário" onClick={async () => {
          const {error} = await db.from("feed_comentarios").delete().eq("id", c.id);
          if (error) setEstado("Não foi possível apagar o comentário."); else await lerComentarios();
        }}><Trash2 size={16} aria-hidden="true" /></button>}
      </div>
        {c.palpite && bonusComentarios[c.id] !== undefined && (
          <p className="feed-bonus-selo">✨ Reconhecido · +{bonusComentarios[c.id]} pts</p>
        )}
        {eu.vaga === 1 && c.palpite && bonusComentarios[c.id] === undefined && <form className="feed-bonus-form" onSubmit={async evento => {
          evento.preventDefault();
          const pontos = Number(new FormData(evento.currentTarget).get("bonus"));
          const { error } = await db.rpc("feed_premiar_palpite", { p_comentario: c.id, p_pontos: pontos });
          if (error) setEstado(error.message);
          else {
            setBonusComentarios(atual => ({ ...atual, [c.id]: pontos }));
            setEstado("Pontos extras registrados no ranking.");
          }
        }}><input name="bonus" type="number" min="1" max="100" required aria-label="Pontos extras" placeholder="Pts" /><button>Premiar palpite</button></form>}
      </div>)}
      <form className="feed-interacao-form" onSubmit={comentar}>
        <input aria-label="Comentário" name="comentario" placeholder="Escreva um comentário…" maxLength={500} required />
        <button className="feed-primario" aria-label="Enviar comentário" disabled={ocupado}><Send size={17} aria-hidden="true" /></button>
      </form>
    </div>}
    {estado && <p className="feed-aviso" role="status">{estado}</p>}
  </article>;
}
