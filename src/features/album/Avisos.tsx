import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Bell, ChevronRight, X } from "lucide-react";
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

export function Avisos({ id, abrirDestino, guia }: {
  id: string;
  abrirDestino: (destino: string) => void;
  guia: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const [push, setPush] = useState<keyof typeof notas>("verificando");
  const sino = useRef<HTMLButtonElement>(null);
  const painel = useRef<HTMLDialogElement>(null);
  const { lista, estado, toast, atualizar, marcar, marcarTodos, naoLido, limparToast } = useAvisosAlbum(id);
  const novos = lista.filter(a => naoLido(a.id));
  const historico = lista.filter(a => !naoLido(a.id));

  function fechar() {
    painel.current?.close();
    setAberto(false);
    sino.current?.focus();
  }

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
    return (
      <li key={a.id}>
        <a href={destino} onClick={evento => abrir(evento, destino, a.id)}>
          <span>{a.autor} adicionou uma foto.<time dateTime={a.criado_em}>{horario.format(new Date(a.criado_em))}</time></span>
          <ChevronRight size={16} aria-hidden="true" />
        </a>
      </li>
    );
  }

  return (
    <aside className="avisos">
      <button ref={sino} className="sino" data-guia="avisos"
        aria-label="Notificações" aria-expanded={aberto}
        aria-controls={aberto ? "painel-avisos" : undefined}
        aria-description={novos.length ? "Há avisos não lidos" : undefined}
        onClick={() => {
          if (aberto) fechar();
          else { setAberto(true); limparToast(); void atualizar(); }
        }}>
        <Bell key={toast?.texto ?? "sino"} className={toast ? "ohana-sino-novo" : undefined} size={19} aria-hidden="true" />
        {novos.length > 0 && <i aria-hidden="true" />}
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
            {estado === "pronto" && !lista.length && <p>As novas fotos da família aparecem aqui.</p>}
            {novos.length > 0 && (
              <section>
                <div className="caixa-avisos__grupo">
                  <h3>Não lidos</h3>
                  <button type="button" onClick={() => { marcarTodos(); painel.current?.querySelector<HTMLButtonElement>("header button")?.focus(); }}>Marcar tudo como lido</button>
                </div>
                <ul>{novos.map(item)}</ul>
              </section>
            )}
            {historico.length > 0 && <section><h3>Histórico</h3><ul>{historico.map(item)}</ul></section>}
          </div>
          <footer>
            <p role="status">{notas[push]}</p>
            {(push === "disponivel" || push === "ativando" || push === "erro") &&
              <button type="button" disabled={push === "ativando"} onClick={ativar}>Ativar no aparelho</button>}
          </footer>
        </dialog>
      )}
      {toast && !aberto && (
        <div role="status">
          <a className="toast-album" href={toast.destino}
            onClick={evento => abrir(evento, toast.destino, toast.id)}>
            <Bell size={16} aria-hidden="true" />{toast.texto}
          </a>
        </div>
      )}
    </aside>
  );
}
