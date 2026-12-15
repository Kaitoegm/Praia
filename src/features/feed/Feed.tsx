import { formatos } from "../jogos/formatos";
import { useEffect, useState, type FormEvent } from "react";
import { Camera, MessageCircle, Plus, Trophy } from "lucide-react";
import { db, type Pessoa } from "../acesso/client";
import { apiFotos } from "../album/fotos";
import { classificar } from "../jogos/Ranking";
import "./feed.css";

type Post = { id: string; vaga: number; autor: string; texto: string; foto: string | null; missao: string | null; opcoes: string[] | null; criado_em: string };
type Comentario = { id: string; autor: string; texto: string; palpite: boolean };
const reacoes = ["Me fez rir", "Que criativo", "Foto linda"];
const tamanho = 12;

export function Feed({ pessoas, eu, vaga, postId }: { pessoas: Pessoa[]; eu: Pessoa; vaga?: number; postId?: string }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [estado, setEstado] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [mais, setMais] = useState(false);
  const [compor, setCompor] = useState<"foto" | "enquete">();
  const [cor, setCor] = useState<{cor: string; amostra: string}>();
  const [pontos, setPontos] = useState<number>();
  const missaoId = new URLSearchParams(location.search).get("missao");
  const perfil = pessoas.find(p => p.vaga === vaga && p.usuario_id);

  async function carregar(continuar = false) {
    setCarregando(true);
    setEstado("");
    let consulta = db.from("feed_posts").select("*").order("criado_em", { ascending: false }).order("id", { ascending: false }).limit(tamanho + 1);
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
    if (error) setEstado("Não foi possível carregar as publicações.");
    else {
      setPosts(atuais => [...(continuar ? atuais : []), ...data.slice(0, tamanho)]);
      setMais(data.length > tamanho);
    }
    setCarregando(false);
  }

  useEffect(() => {
    void carregar();
    if (vaga !== undefined) void apiFotos<{vaga: number; cor: string; amostra: string}[]>("?acao=capitulos-familia")
      .then(lista => setCor(lista.find(item => item.vaga === vaga))).catch(() => setCor(undefined));
    if (vaga !== undefined) void Promise.all([db.rpc("historico_jogos"), db.rpc("pontos_das_missoes")]).then(([jogos, missoes]) => {
      if (!jogos.error && !missoes.error) setPontos(classificar(pessoas, jogos.data ?? [], missoes.data ?? {}).find(p => p.vaga === vaga)?.total);
    });
  }, [vaga, postId, missaoId, pessoas]);

  async function publicar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = new FormData(evento.currentTarget);
    const id = crypto.randomUUID();
    const foto = form.get("foto");
    const caminho = compor === "foto" ? eu.usuario_id + "/" + id : null;
    setCarregando(true);
    try {
      if (caminho && foto instanceof File) {
        const { error } = await db.storage.from("feed-privado").upload(caminho, foto);
        if (error) throw error;
      }
      const { error } = await db.rpc("feed_publicar", {
        p_id: id, p_texto: form.get("texto"), p_foto: caminho,
        p_opcoes: compor === "enquete" ? form.getAll("opcao").map(String).map(o => o.trim()).filter(Boolean) : null,
      });
      if (error) throw error;
      setCompor(undefined);
      await carregar();
    } catch (erro) {
      setEstado(erro instanceof Error ? erro.message : "Não foi possível publicar. Tente novamente.");
      setCarregando(false);
    }
  }

  if (vaga !== undefined && !perfil) return <p>Viajante indisponível.</p>;
  return <section className="ohana-feed">
    <header className="feed-topo">
      {perfil && <Avatar pessoa={perfil} />}
      <h1>{perfil?.nome ?? (postId ? "Publicação" : "Início")}</h1>
      {perfil && cor && <span className="feed-cor"><i style={{ backgroundColor: cor.amostra }} />{cor.cor}</span>}
      {perfil && pontos !== undefined && <span><Trophy size={16} /> {pontos} pontos</span>}
      {!perfil && !postId && <button type="button" onClick={() => setCompor(compor ? undefined : "foto")}><Plus size={18} /> Publicar</button>}
    </header>
    {!perfil && !postId && <a className="feed-missao" href="/jogos"><Camera size={20} /> Sua missão de hoje <span aria-hidden="true">→</span></a>}
    {compor && <form className="feed-cartao feed-form" onSubmit={publicar}>
      <div className="feed-acoes">
        <button type="button" aria-pressed={compor === "foto"} onClick={() => setCompor("foto")}>Foto</button>
        <button type="button" aria-pressed={compor === "enquete"} onClick={() => setCompor("enquete")}>Enquete</button>
      </div>
      {compor === "foto" && <label>Foto<input name="foto" type="file" accept="image/jpeg,image/png,image/webp" required /></label>}
      <label>{compor === "foto" ? "Legenda" : "Pergunta"}<textarea name="texto" maxLength={500} required={compor === "enquete"} /></label>
      {compor === "enquete" && [1, 2, 3, 4].map(n => <label key={n}>Opção {n}<input name="opcao" maxLength={100} required={n <= 2} /></label>)}
      <button disabled={carregando}>Enviar publicação</button>
    </form>}
    {estado && <p role="alert">{estado} <button onClick={() => void carregar()}>Atualizar</button></p>}
    {carregando && <p role="status">Carregando…</p>}
    {!carregando && !posts.length && !estado && <p>{postId ? "Publicação indisponível." : "Ainda não há publicações."}</p>}
    <div className={perfil ? "feed-grade" : "feed-lista"}>
      {posts.map(post => <Cartao key={post.id} post={post} pessoas={pessoas} eu={eu} mini={Boolean(perfil)} remover={() => setPosts(lista => lista.filter(p => p.id !== post.id))} />)}
    </div>
    {mais && <button disabled={carregando} onClick={() => void carregar(true)}>Ver mais</button>}
  </section>;
}

function Avatar({ pessoa }: { pessoa?: Pessoa }) {
  return pessoa?.avatar ? <img className="feed-avatar" src={pessoa.avatar} alt="" /> : <span className="feed-avatar">{pessoa?.nome[0] ?? "?"}</span>;
}

function Cartao({ post, pessoas, eu, mini, remover }: { post: Post; pessoas: Pessoa[]; eu: Pessoa; mini: boolean; remover: () => void }) {
  const [detalhes, setDetalhes] = useState<{ instrucao: string; complemento: string | null; revelado: boolean }>();
  const [confirmarGrupo, setConfirmarGrupo] = useState(false);
  const [comparacao, setComparacao] = useState<string[]>([]);
  const [extras, setExtras] = useState<string[]>([]);
  const [adivinhar, setAdivinhar] = useState(false);
  const [imagem, setImagem] = useState<string>();
  const [aberto, setAberto] = useState(false);
  const [comentarios, setComentarios] = useState<Comentario[]>([]);
  const [voto, setVoto] = useState<number>();
  const [resultado, setResultado] = useState<Record<number, number>>({});
  const [estado, setEstado] = useState("");
  const [ocupado, setOcupado] = useState(false);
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

  async function lerComentarios() {
    const { data, error } = await db.from("feed_comentarios").select("id,autor,texto,palpite").eq("post", post.id).order("criado_em").limit(100);
    if (error) setEstado("Não foi possível carregar os comentários.");
    else setComentarios(data);
  }

  async function escolher(tipo: "voto" | "reacao", valor: number) {
    setOcupado(true);
    const { error } = await db.rpc("feed_escolher", { p_post: post.id, p_tipo: tipo, p_valor: valor });
    if (error) setEstado(error.message);
    else if (tipo === "voto") {
      setVoto(valor);
      await resultados();
    } else setEstado("Reação enviada.");
    setOcupado(false);
  }

  async function comentar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = evento.currentTarget;
    const texto = new FormData(form).get("comentario");
    setOcupado(true);
    const { error } = await db.from("feed_comentarios").insert({ post: post.id, texto });
    if (error) setEstado("Não foi possível enviar o comentário.");
    else { form.reset(); await lerComentarios(); }
    setOcupado(false);
  }

  if (mini) return <a href={"/feed/" + post.id} aria-label={post.texto || "Abrir foto"}>{imagem ? <img src={imagem} alt="" loading="lazy" /> : post.texto}</a>;
  const encerrou = Date.now() >= Date.parse(post.criado_em) + 86400000;
  return <article className="feed-cartao">
    <header>
      <a href={"/perfil/" + post.vaga}><Avatar pessoa={pessoa} /> {pessoa?.nome}</a>
      <a href={"/feed/" + post.id}><time dateTime={post.criado_em}>{new Date(post.criado_em).toLocaleDateString("pt-BR")}</time></a>
    </header>
    {detalhes && <p><strong>{post.texto}</strong><br />{detalhes.instrucao}</p>}
    {(post.foto || post.missao) && <div className="feed-foto">{imagem && <img src={imagem} alt={post.texto || "Foto da viagem"} loading="lazy" />}</div>}
    {!detalhes && post.texto && <p>{post.texto}</p>}
    {extras.length > 0 && <div className="feed-comparacao">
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
    {adivinhar && !detalhes?.revelado && <form onSubmit={async evento => {
      evento.preventDefault();
      setOcupado(true);
      const { error } = await db.rpc("feed_palpite", { p_post: post.id, p_texto: new FormData(evento.currentTarget).get("palpite") });
      if (error) setEstado(error.message);
      else { await carregarDetalhes(); setAberto(true); await lerComentarios(); }
      setOcupado(false);
    }}><input name="palpite" aria-label="Seu palpite" maxLength={500} required /><button disabled={ocupado}>Enviar e revelar</button></form>}
    {comparacao.length > 0 && <div className="feed-comparacao">{comparacao.map((src, i) =>
      <a key={src} href={src} target="_blank" rel="noreferrer"><img src={src} alt={post.opcoes?.[i] ?? "Versão da pose"} /></a>
    )}</div>}
    {post.opcoes && <div className="feed-opcoes">{post.opcoes.map((opcao, i) => <button type="button" key={opcao} disabled={encerrou || ocupado} aria-pressed={voto === i + 1} onClick={() => void escolher("voto", i + 1)}>
      {opcao}{(voto || encerrou) ? " · " + (resultado[i + 1] ?? 0) : ""}
    </button>)}</div>}
    <div className="feed-acoes">
      {reacoes.map((r, i) => <button key={r} disabled={ocupado} onClick={() => void escolher("reacao", i + 1)}>{r}</button>)}
      <button aria-expanded={aberto} onClick={() => { setAberto(!aberto); if (!aberto) void lerComentarios(); }}><MessageCircle size={16} /> Comentários</button>
    </div>
    {aberto && <div className="feed-comentarios">
      {comentarios.map(c => <div key={c.id}><p><strong>{pessoas.find(p => p.usuario_id === c.autor)?.nome}</strong>{" "}{c.texto}
        {(c.autor === eu.usuario_id || eu.vaga === 1) && <button onClick={async () => {
          const {error} = await db.from("feed_comentarios").delete().eq("id", c.id);
          if (error) setEstado("Não foi possível apagar o comentário."); else await lerComentarios();
        }}>Apagar</button>}
      </p>
        {eu.vaga === 1 && c.palpite && <form onSubmit={async evento => {
          evento.preventDefault();
          const pontos = Number(new FormData(evento.currentTarget).get("bonus"));
          const { error } = await db.rpc("feed_premiar_palpite", { p_comentario: c.id, p_pontos: pontos });
          setEstado(error?.message ?? "Pontos extras registrados no ranking.");
        }}><input name="bonus" type="number" min="1" max="100" required aria-label="Pontos extras" /><button>Premiar palpite</button></form>}
      </div>)}
      <form onSubmit={comentar}><input aria-label="Comentário" name="comentario" maxLength={500} required /><button disabled={ocupado}>Enviar</button></form>
    </div>}
    {eu.vaga === 1 && <button onClick={async () => {
      const { error } = await db.from("feed_posts").update({ oculto: true }).eq("id", post.id);
      if (error) setEstado("Não foi possível ocultar."); else remover();
    }}>Ocultar publicação</button>}
    {estado && <p role="status">{estado}</p>}
  </article>;
}
