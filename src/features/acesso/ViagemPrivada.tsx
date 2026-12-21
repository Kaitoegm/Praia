import { Settings } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { CalendarDays, Camera, House, Gamepad2, SquarePlus, Trophy, UserRound } from "lucide-react";
import { Marca } from "../../app/Marca";
import { Perfil } from "./Perfil";
import { db, type Pessoa, type Viagem } from "./client";
import { Entrada } from "./Entrada";
import { CarregamentoOhana } from "./CarregamentoOhana";
import { Ranking } from "../jogos/Ranking";
import { JogosDiarios } from "../jogos/JogosDiarios";
import { usarFraseDiaria } from "../jogos/usarFraseDiaria";
import { MinhaCor } from "../album/MinhaCor";
import { Avisos } from "../album/Avisos";
import { ConfigurarViagem } from "../viagem/ConfigurarViagem";

import { RoletaCor } from "./RoletaCor";

const Feed = lazy(() => import("../feed/Feed").then(m => ({ default: m.Feed })));
const GuiaTucano = lazy(() => import("./GuiaTucano").then(m => ({default:m.GuiaTucano})));
const RoletaFrase = lazy(() => import("../jogos/RoletaFrase").then(m => ({ default: m.RoletaFrase })));
const carregarAgenda = () => import("../agenda/Agenda");
const Agenda = lazy(() => carregarAgenda().then(m => ({ default: m.Agenda })));

export function ViagemPrivada() {
  const [sorteio, setSorteio] = useState<string | null>(() => sessionStorage.getItem("ohana-primeira-cor"));
  function primeiroPerfil(id: string) {
    sessionStorage.setItem("ohana-primeira-cor", id);
    setSorteio(id);
  }
  function continuar() {
    sessionStorage.setItem("ohana-guia-pendente", sorteio ?? "");
    sessionStorage.removeItem("ohana-primeira-cor");
    setSorteio(null);
  }
  const [identidade, setIdentidade] = useState<string | null | undefined>(
    undefined,
  );
  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_event, s) =>
      setIdentidade(s?.user.id ?? null),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (identidade && location.pathname === "/entrar")
      location.replace("/feed");
  }, [identidade]);
  return (
    <div className="shell ohana-app">
      {(identidade && sorteio === identidade) && <header className="brand ohana-cabecalho">
        <Marca />
        <span className="ohana-cabecalho__nome" aria-hidden="true">Ohana</span>
      </header>}
      {identidade === undefined ? (
        <main><CarregamentoOhana /></main>
      ) : identidade && sorteio === identidade ? (
        <RoletaCor continuar={continuar} />
      ) : identidade ? (
        <Area key={identidade} id={identidade} />
      ) : (
        <main>
          <Entrada primeiroPerfil={primeiroPerfil} />
        </main>
      )}
    </div>
  );
}
function Area({ id }: { id: string }) {
  const [guia, setGuia] = useState(() => sessionStorage.getItem("ohana-guia-pendente") === id);
  const [atalhoAvisos, setAtalhoAvisos] = useState<{ origem: HTMLButtonElement }>();
  const [viagem, setViagem] = useState<Viagem | null>(null);
  const { frase, publicar } = usarFraseDiaria(viagem);
  const chaveRoleta = frase?.sorteado ? `ohana-frase-vista:${id}:${frase.dia}` : null;
  const [roletaVista, setRoletaVista] = useState<string>();
  const [fotoDaMissao, setFotoDaMissao] = useState<File>();
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [erro, setErro] = useState(false);
  const [url, setUrl] = useState(() => location.pathname + location.search);
  const [visita, setVisita] = useState(0);
  const [aberturaInicial, setAberturaInicial] = useState(true);
  const [comporFeedSinal, setComporFeedSinal] = useState(0);
  const ultimaConsulta = useRef(0);
  const consultaAtual = useRef(0);
  const principal = useRef<HTMLElement>(null);
  function mostrar(destino: string) {
    setAberturaInicial(false);
    setUrl(destino);
    principal.current?.focus({ preventScroll: true });
    principal.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }

  useEffect(() => {
    const voltar = () => mostrar(location.pathname + location.search);
    window.addEventListener("popstate", voltar);
    void carregarAgenda().catch(() => {});
    return () => window.removeEventListener("popstate", voltar);
  }, []);
  async function reload() {
    const consulta = ++consultaAtual.current;
    ultimaConsulta.current = Date.now();
    const [v, p] = await Promise.all([
      db.from("viagens").select("*").single(),
      db
        .from("participantes")
        .select("vaga,nome,avatar,usuario_id")
        .order("vaga"),
    ]);
    if (consulta !== consultaAtual.current) return;
    setErro(Boolean(v.error || p.error));
    setViagem(v.data);
    setPessoas(p.data ?? []);
  }
  useEffect(() => {
    void reload();
    const atualizar = () => {
      if (!document.hidden && Date.now() - ultimaConsulta.current > 30000) void reload();
    };
    document.addEventListener('visibilitychange', atualizar);
    return () => document.removeEventListener('visibilitychange', atualizar);
  }, []);
  const eu = pessoas.find((p) => p.usuario_id === id);
  const path = url.split("?")[0];
  const telaJogos = path === "/jogos" || path === "/ranking";
  const naHomeFeed = Boolean(eu) && (path === "/" || path === "/feed");
  function abrirJogos(destino: "/jogos" | "/ranking") {
    if (destino === url) return;
    history.pushState(null, "", destino);
    mostrar(destino);
  }
  const abas = [
    { path: "/feed", label: "Início", Icon: House },
    { path: "/agenda", label: "Agenda", Icon: CalendarDays },
    { path: "/jogos", label: "Jogos", Icon: Trophy },
    { path: "/album", label: "Álbum", Icon: Camera },
    { path: "/perfil", label: "Perfil", Icon: UserRound },
  ];
  return (
    <>
      <header className="brand ohana-cabecalho">
        <Marca />
        <div className="ohana-cabecalho__identidade">
          <span className="ohana-cabecalho__nome" aria-hidden="true">Ohana</span>
          {!naHomeFeed && (
            <span className={frase?.texto ? "ohana-cabecalho__frase frase-publicada" : "ohana-cabecalho__frase"}>
              {frase?.texto ?? "Férias em família a beira-mar"}
              {frase?.autor && <small>— {frase.autor}</small>}
            </span>
          )}
        </div>
        <div className="ohana-cabecalho__acoes">
          {naHomeFeed && (
            <button
              type="button"
              className="ohana-cabecalho__acao"
              aria-label="Publicar"
              title="Publicar"
              onClick={() => setComporFeedSinal(n => n + 1)}
            >
              <SquarePlus size={25} strokeWidth={1.7} aria-hidden="true" />
            </button>
          )}
          <Avisos id={id} pessoas={pessoas} guia={guia} atalho={atalhoAvisos} abrirDestino={destino => {
            if (destino === url) setVisita(n => n + 1);
            if (location.pathname + location.search !== destino) history.pushState(null, "", destino);
            mostrar(destino);
          }} />
        </div>
      </header>
      <main key={visita} ref={principal} tabIndex={-1}>
        {erro ? (
          <p>
            Não foi possível abrir sua viagem.{" "}
            <button onClick={reload}>Tentar novamente</button>
          </p>
        ) : !viagem ? (
          aberturaInicial ? <CarregamentoOhana /> : <p role="status">Carregando viagem…</p>
        ) : path === "/perfil" && eu ? (
          <Perfil pessoa={eu} reload={reload} abrirGuia={() => setGuia(true)}
            abrirAvisos={origem => setAtalhoAvisos({ origem })}
            abrirAlbum={() => {
              history.pushState(null, "", "/album");
              mostrar("/album");
            }} />
        ) : path === "/configurar" && eu?.vaga === 1 ? (
          <ConfigurarViagem viagem={viagem} pessoas={pessoas} reload={reload} />
        ) : (
          <>
            {eu && (path === "/" || /^\/(feed(?:\/[\w-]+)?|perfil\/\d+)$/.test(path)) ? (
              <>
                {naHomeFeed && frase?.minha_vez && !frase.texto && (
                  <a
                    className="ohana-frase-banner"
                    href="/jogos"
                    onClick={event => {
                      event.preventDefault();
                      history.pushState(null, "", "/jogos");
                      mostrar("/jogos");
                    }}
                  >
                    <span>✨ É a sua vez de escrever a frase do dia!</span>
                    <span aria-hidden="true" style={{ flex: "none" }}>→</span>
                  </a>
                )}
                <Suspense fallback={<p role="status">Carregando publicações…</p>}>
                  <Feed key={path} pessoas={pessoas} eu={eu}
                    vaga={path.startsWith("/perfil/") ? Number(path.split("/")[2]) : undefined}
                    postId={path.startsWith("/feed/") ? path.split("/")[2] : undefined}
                    abrirCompor={comporFeedSinal} />
                </Suspense>
              </>
            ) : path === "/agenda" ? (
              <Suspense fallback={aberturaInicial ? <CarregamentoOhana /> : <p role="status">Carregando agenda…</p>}>
                <Agenda viagem={viagem} admin={eu?.vaga === 1} aberturaInicial={aberturaInicial} />
              </Suspense>
            ) : telaJogos ? (
              <>
                <div className="ohana-jogos-modos" role="group" aria-label="Modo de Jogos">
                  <button type="button" aria-pressed={path === "/jogos"} onClick={() => abrirJogos("/jogos")}><Gamepad2 size={19} aria-hidden="true"/><span>Jogos</span></button>
                  <button type="button" aria-pressed={path === "/ranking"} onClick={() => abrirJogos("/ranking")}><Trophy size={18} aria-hidden="true"/><span>Ranking</span></button>
                </div>
                {path === "/ranking" ? <Ranking pessoas={pessoas} eu={eu} fuso={viagem.fuso} /> :
                  <JogosDiarios viagem={viagem} pessoas={pessoas} eu={eu} frase={frase} publicarFrase={publicar}
                    usarNoAlbum={arquivo => {
                      setFotoDaMissao(arquivo);
                      history.pushState(null, "", "/album");
                      mostrar("/album");
                    }} />}
              </>
            ) : path === "/album" ? (
              <MinhaCor
                key={url}
                usuario={id}
                pessoas={pessoas}
                minhaVaga={eu?.vaga ?? 0}
                fotoDaMissao={fotoDaMissao}
                limparFotoDaMissao={() => setFotoDaMissao(undefined)}
              />
            ) : (
              <section>
                <h2>{abas.find((a) => a.path === path)?.label ?? "Agenda"}</h2>
                <p className="empty">Página indisponível.</p>
              </section>
            )}
            {eu?.vaga === 1 && <a href="/configurar" className="botao-ohana"><Settings size={17} aria-hidden="true"/> Configurar viagem</a>}
          </>
        )}
      </main>
      <nav className="ohana-abas" aria-label="Navegação principal">
        {abas.map(({ path: href, label, Icon }) => (
          <a
            href={href}
            data-aba={href === "/jogos" ? "ranking" : href.slice(1)}
            onClick={event => {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              if (location.pathname === href) setVisita(n => n + 1);
              if (location.pathname + location.search !== href) history.pushState(null, "", href);
              mostrar(href);
              if (Date.now() - ultimaConsulta.current > 30000) void reload();
            }}
            key={href}
            aria-current={path === href || path.startsWith(href + "/") || (href === "/feed" && path === "/") || (href === "/jogos" && telaJogos) ? "page" : undefined}
          >
            <span className="ohana-abas__icone"><Icon size={22} strokeWidth={1.8} aria-hidden="true" /></span>
            {label}
          </a>
        ))}
      </nav>
      {!guia && frase && chaveRoleta && roletaVista !== chaveRoleta &&
        !localStorage.getItem(chaveRoleta) && <Suspense fallback={null}>
          <RoletaFrase key={chaveRoleta} frase={frase} fechar={() => {
            localStorage.setItem(chaveRoleta, "1");
            setRoletaVista(chaveRoleta);
          }} />
        </Suspense>}
      {guia && <Suspense fallback={null}><GuiaTucano abrirTela={destino => {
        if (location.pathname + location.search !== destino) history.pushState(null, "", destino);
        mostrar(destino);
      }} fechar={() => {
        sessionStorage.removeItem("ohana-guia-pendente");
        setGuia(false);
      }} /></Suspense>}
    </>
  );
}
