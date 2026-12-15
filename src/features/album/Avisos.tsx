import { db } from "../acesso/client";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { CheckCheck, Image, X } from "lucide-react";
import type { Pessoa } from "../acesso/client";
import { apiFotos } from "./fotos";
import { linkFoto, useAvisosAlbum, type AvisoAlbum } from "./useAvisosAlbum";

const horario = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const consultaMobile = "(max-width: 600px)";
const suportaPush = () => window.isSecureContext && "Notification" in window &&
  "PushManager" in window && "serviceWorker" in navigator;

const notas = {
  verificando: "Verificando avisos neste aparelho…",
  indisponivel: "Acompanhe os avisos neste painel. No iPhone, adicione o site à Tela de Início para ativar.",
  bloqueado: "Avisos bloqueados. Permita notificações do OHANA nas configurações do aparelho.",
  disponivel: "Receba avisos de novas fotos mesmo com o site fechado.",
  ativando: "Ativando avisos neste aparelho…",
  ativo: "Avisos ativos neste aparelho.",
  erro: "Não foi possível configurar os avisos. Tente novamente.",
};

function SinoConcha({ tamanho, animado = false }: { tamanho: number; animado?: boolean }) {
  return <img src="/ohana-concha.webp" width={tamanho} height={tamanho} alt=""
    className={animado ? "ohana-sino-novo" : undefined} />;
}

export function Avisos({ id, pessoas, abrirDestino, guia, atalho }: {
  id: string;
  pessoas: Pessoa[];
  abrirDestino: (destino: string) => void;
  guia: boolean;
  atalho?: { origem: HTMLButtonElement };
}) {
  const [feed, setFeed] = useState<{ id: string; post: string; nome: string; tipo: string; criado_em: string }[]>([]);
  const chaveFeed = "ohana-feed-lido:" + id;
  const [lidoFeed, setLidoFeed] = useState(() => localStorage.getItem(chaveFeed) ?? "");
  const novoFeed = feed.some(aviso => aviso.criado_em > lidoFeed);
  useEffect(() => {
    let ativo = true;
    const atualizarFeed = async () => {
      if (document.hidden) return;
      const { data } = await db.rpc("feed_avisos");
      if (ativo && data) setFeed(data);
    };
    void atualizarFeed();
    const timer = window.setInterval(atualizarFeed, 20000);
    document.addEventListener("visibilitychange", atualizarFeed);
    return () => {
      ativo = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", atualizarFeed);
    };
  }, [id]);

  const [miniaturas, setMiniaturas] = useState<Record<number, string>>({});
  const [aberto, setAberto] = useState(false);
  const [push, setPush] = useState<keyof typeof notas>("verificando");
  const sino = useRef<HTMLButtonElement>(null);
  const painel = useRef<HTMLDialogElement>(null);
  const ultimoAtalho = useRef<typeof atalho>(undefined);
  const focoAnterior = useRef<HTMLButtonElement>(null);
  const { lista, estado, toast, atualizar, marcar, marcarTodos, naoLido, limparToast } = useAvisosAlbum(id);
  const novos = lista.filter(a => naoLido(a.id));
  const historico = lista.filter(a => !naoLido(a.id));
  const ids = lista.map(a => a.id).join(",");

  useEffect(() => {
    if (!aberto || !ids) return;
    let ativo = true;
    apiFotos<{ id: number; mini: string }[]>(`?acao=miniaturas-avisos&ids=${ids}`)
      .then(fotos => {
        if (ativo) setMiniaturas(Object.fromEntries(fotos.map(foto => [foto.id, foto.mini])));
      })
      .catch(() => { if (ativo) setMiniaturas({}); });
    return () => { ativo = false; };
  }, [aberto, ids]);

  function fechar() {
    painel.current?.close();
    setAberto(false);
    (focoAnterior.current?.isConnected ? focoAnterior.current : sino.current)?.focus();
    focoAnterior.current = null;
  }

  useEffect(() => {
    if (!atalho || ultimoAtalho.current === atalho) return;
    ultimoAtalho.current = atalho;
    focoAnterior.current = atalho.origem;
    setAberto(true);
    limparToast();
    void atualizar();
  }, [atalho, limparToast, atualizar]);

  useEffect(() => {
    const caixa = painel.current;
    if (!aberto || !caixa) return;
    const mobile = matchMedia(consultaMobile);
    function posicionar() {
      if (!caixa) return;
      caixa.close();
      if (mobile.matches && !guia) caixa.showModal();
      else caixa.show();
      if (!guia) caixa.querySelector("button")?.focus();
    }
    posicionar();
    mobile.addEventListener("change", posicionar);
    return () => {
      mobile.removeEventListener("change", posicionar);
      caixa.close();
    };
  }, [aberto, guia]);

  useEffect(() => {
    if (!aberto) return;
    if (!suportaPush()) { setPush("indisponivel"); return; }
    if (Notification.permission === "denied") { setPush("bloqueado"); return; }
    let ativo = true;
    setPush("verificando");
    navigator.serviceWorker.getRegistration()
      .then(reg => reg?.pushManager.getSubscription())
      .then(sub => {
        if (ativo) setPush(Notification.permission === "granted" && sub &&
          localStorage.getItem("ohana-push-perfil") === id ? "ativo" : "disponivel");
      })
      .catch(() => { if (ativo) setPush("erro"); });
    return () => { ativo = false; };
  }, [aberto, id]);

  async function ativar() {
    setPush("ativando");
    try {
      if (!suportaPush()) { setPush("indisponivel"); return; }
      const permissao = await Notification.requestPermission();
      if (permissao !== "granted") {
        setPush(permissao === "denied" ? "bloqueado" : "disponivel");
        return;
      }
      await navigator.serviceWorker.register("/avisos-sw.js");
      const reg = await navigator.serviceWorker.ready;
      const { chave } = await apiFotos<{ chave: string }>("?acao=push");
      const key = Uint8Array.from(
        atob(chave.replace(/-/g, "+").replace(/_/g, "/")),
        c => c.charCodeAt(0),
      );
      const sub = (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
      await apiFotos("?acao=push", JSON.stringify(sub));
      localStorage.setItem("ohana-push-perfil", id);
      setPush("ativo");
    } catch {
      setPush("erro");
    }
  }

  function abrir(evento: MouseEvent<HTMLAnchorElement>, destino: string, idAviso?: number) {
    if (evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.altKey || evento.shiftKey) return;
    evento.preventDefault();
    if (idAviso !== undefined) marcar(idAviso);
    if (aberto) fechar();
    limparToast();
    abrirDestino(destino);
  }

  function item(a: AvisoAlbum) {
    const destino = linkFoto(a);
    const retrato = pessoas.find(p => p.vaga === a.vaga)?.avatar;
    const iniciais = a.autor.trim().split(/\s+/).slice(0, 2).map(nome => nome[0]).join("");
    return (
      <li key={a.id}>
        <a href={destino} onClick={evento => abrir(evento, destino, a.id)}>
          <span className="caixa-avisos__avatar" aria-hidden="true">
            {iniciais}
            {retrato && <img key={retrato} src={retrato} alt="" width="40" height="40"
              loading="lazy" decoding="async" onError={e => { e.currentTarget.hidden = true; }} />}
          </span>
          <span className="caixa-avisos__texto">
            <strong>{a.autor}</strong> adicionou uma foto.
            <time dateTime={a.criado_em}>{horario.format(new Date(a.criado_em))}</time>
          </span>
          <span className="caixa-avisos__miniatura" aria-hidden="true">
            <Image size={20} />
            {miniaturas[a.id] && <img key={miniaturas[a.id]} src={miniaturas[a.id]} alt="" width="56" height="56"
              loading="lazy" decoding="async" onError={e => { e.currentTarget.hidden = true; }} />}
          </span>
        </a>
      </li>
    );
  }

  return (
    <aside className="avisos">
      <button ref={sino} className="sino" data-guia="avisos"
        aria-label="Notificações" aria-expanded={aberto}
        aria-controls={aberto ? "painel-avisos" : undefined}
        aria-description={(novos.length || novoFeed) ? "Há avisos não lidos" : undefined}
        onClick={() => {
          if (aberto) fechar();
          else { setAberto(true); limparToast(); void atualizar(); }
        }}>
        <SinoConcha key={toast?.texto ?? "sino"} animado={Boolean(toast)} tamanho={50} />
        {(novos.length > 0 || novoFeed) && <i aria-hidden="true" />}
      </button>
      {aberto && (
        <dialog ref={painel} id="painel-avisos" className="caixa-avisos" aria-labelledby="titulo-avisos"
          onCancel={evento => { evento.preventDefault(); fechar(); }}
          onKeyDown={evento => {
            if (evento.key === "Escape") { evento.preventDefault(); fechar(); }
          }}>
          <header>
            <h2 id="titulo-avisos">Notificações</h2>
            <button type="button" aria-label="Fechar notificações" onClick={fechar}>
              <X size={18} aria-hidden="true" />
            </button>
          </header>
          <div className="caixa-avisos__lista">
            {estado === "carregando" && <p role="status">Carregando avisos…</p>}
            {estado === "erro" && <p role="status">Não foi possível atualizar os avisos. <button type="button" onClick={atualizar}>Tentar novamente</button></p>}
            {feed.length > 0 && <section><h3>Feed da Família</h3><ul>
              {feed.map(aviso => <li key={aviso.id}><button type="button" onClick={() => {
                const ultima = feed[0].criado_em;
                setLidoFeed(ultima);
                localStorage.setItem(chaveFeed, ultima);
                fechar();
                abrirDestino("/feed/" + aviso.post);
              }}>{aviso.nome} {aviso.tipo === "foto" ? "publicou uma foto" : "comentou na sua publicação"}</button></li>)}
            </ul></section>}
            {estado === "pronto" && !lista.length && !feed.length && <p>As novas fotos da família aparecem aqui.</p>}
            {novos.length > 0 && (
              <section>
                <div className="caixa-avisos__grupo">
                  <h3>Não lidos</h3>
                  <button className="caixa-avisos__marcar" type="button" onClick={() => {
                    marcarTodos();
                    painel.current?.querySelector<HTMLButtonElement>("header button")?.focus();
                  }}>
                    <CheckCheck size={17} aria-hidden="true" />
                    <span>Marcar tudo como lido</span>
                  </button>
                </div>
                <ul>{novos.map(item)}</ul>
              </section>
            )}
            {historico.length > 0 && <section><h3>Histórico</h3><ul>{historico.map(item)}</ul></section>}
          </div>
          <footer className="caixa-avisos__aparelho">
            <span className="caixa-avisos__icone" aria-hidden="true"><SinoConcha tamanho={34} /></span>
            <p role="status">{notas[push]}</p>
            {(push === "disponivel" || push === "ativando" || push === "erro") &&
              <button className="caixa-avisos__ativar" type="button" aria-label="Ativar no aparelho"
                disabled={push === "ativando"} onClick={ativar}>
                {push === "ativando" ? "Ativando…" : "Ativar"}
              </button>}
          </footer>
        </dialog>
      )}
      {toast && !aberto && (
        <div role="status">
          <a className="toast-album" href={toast.destino}
            onClick={evento => abrir(evento, toast.destino, toast.id)}>
            <SinoConcha tamanho={24} />{toast.texto}
          </a>
        </div>
      )}
    </aside>
  );
}
