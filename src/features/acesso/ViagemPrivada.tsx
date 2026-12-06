import { Settings } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { CalendarDays, Camera, Trophy, UserRound } from "lucide-react";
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

const GuiaTucano = lazy(() => import("./GuiaTucano").then(m => ({default:m.GuiaTucano})));
const Agenda = lazy(() => import("../agenda/Agenda").then(m => ({ default: m.Agenda })));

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
      location.replace("/agenda");
  }, [identidade]);
  return (
    <div className="shell ohana-app">
      {(!identidade || sorteio === identidade) && <header className="brand ohana-cabecalho">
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
  const [viagem, setViagem] = useState<Viagem | null>(null);
  const { frase, publicar } = usarFraseDiaria(viagem);
  const [fotoDaMissao, setFotoDaMissao] = useState<File>();
  const [pessoas, setPessoas] = useState<Pessoa[]>([]);
  const [erro, setErro] = useState(false);
  const [url, setUrl] = useState(() => location.pathname + location.search);
  const [visita, setVisita] = useState(0);
  const [aberturaInicial, setAberturaInicial] = useState(true);
  const ultimaConsulta = useRef(0);
  const consultaAtual = useRef(0);
  const principal = useRef<HTMLElement>(null);
  const [onda, setOnda] = useState<number>();
  const sequenciaOnda = useRef(0);
  const esperaOnda = useRef<number | undefined>(undefined);

  function mostrar(destino: string) {
    setAberturaInicial(false);
    setUrl(destino);
    principal.current?.focus({ preventScroll: true });
    principal.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }

  function navegar(destino: string) {
    window.clearTimeout(esperaOnda.current);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || destino === url) {
      setOnda(undefined);
      mostrar(destino);
      return;
    }
    setOnda(++sequenciaOnda.current);
    // A troca acontece quando a crista já cobriu a área.
    esperaOnda.current = window.setTimeout(() => mostrar(destino), 850);
  }

  useEffect(() => {
    const voltar = () => navegar(location.pathname + location.search);
    window.addEventListener("popstate", voltar);
    return () => window.removeEventListener("popstate", voltar);
  }, [url]);

  useEffect(() => () => window.clearTimeout(esperaOnda.current), []);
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
      if (!document.hidden) void reload();
    };
    document.addEventListener('visibilitychange', atualizar);
    return () => document.removeEventListener('visibilitychange', atualizar);
  }, []);
  const eu = pessoas.find((p) => p.usuario_id === id);
  const path = url.split("?")[0];
  const telaJogos = path === "/jogos" || path === "/ranking";
  function abrirJogos(destino: "/jogos" | "/ranking") {
    if (destino === url) return;
    history.pushState(null, "", destino);
    window.clearTimeout(esperaOnda.current);
    setOnda(undefined);
    mostrar(destino);
  }
  const abas = [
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
          <span className={frase?.texto ? "ohana-cabecalho__frase frase-publicada" : "ohana-cabecalho__frase"}>
            {frase?.texto ?? "Férias em família a beira-mar"}
            {frase?.autor && <small>— {frase.autor}</small>}
          </span>
        </div>
        <Avisos id={id} pessoas={pessoas} guia={guia} abrirDestino={destino => {
          if (destino === url) setVisita(n => n + 1);
          if (location.pathname + location.search !== destino) history.pushState(null, "", destino);
          if (guia) mostrar(destino);
          else navegar(destino);
        }} />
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
          <Perfil pessoa={eu} reload={reload} abrirGuia={() => setGuia(true)} />
        ) : path === "/configurar" && eu?.vaga === 1 ? (
          <ConfigurarViagem viagem={viagem} pessoas={pessoas} reload={reload} />
        ) : (
          <>
            {path === "/agenda" || path === "/" ? (
              <Suspense fallback={aberturaInicial ? <CarregamentoOhana /> : <p role="status">Carregando agenda…</p>}>
                <Agenda viagem={viagem} admin={eu?.vaga === 1} aberturaInicial={aberturaInicial} />
              </Suspense>
            ) : telaJogos ? (
              <>
                <div className="ohana-jogos-modos" role="group" aria-label="Modo de Jogos">
                  <button type="button" aria-pressed={path === "/jogos"} onClick={() => abrirJogos("/jogos")}>Jogos</button>
                  <button type="button" aria-pressed={path === "/ranking"} onClick={() => abrirJogos("/ranking")}>Ranking</button>
                </div>
                {path === "/ranking" ? <Ranking pessoas={pessoas} eu={eu} fuso={viagem.fuso} /> :
                  <JogosDiarios viagem={viagem} pessoas={pessoas} eu={eu} frase={frase} publicarFrase={publicar}
                    usarNoAlbum={arquivo => {
                      setFotoDaMissao(arquivo);
                      history.pushState(null, "", "/album");
                      navegar("/album");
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
              if (guia) mostrar(href);
              else navegar(href);
              if (Date.now() - ultimaConsulta.current > 30000) void reload();
            }}
            key={href}
            aria-current={path === href || (href === "/jogos" && telaJogos) ? "page" : undefined}
          >
            <span className="ohana-abas__icone"><Icon size={20} aria-hidden="true" /></span>
            {label}
          </a>
        ))}
      </nav>
      {guia && <Suspense fallback={null}><GuiaTucano abrirTela={destino => {
        if (location.pathname + location.search !== destino) history.pushState(null, "", destino);
        mostrar(destino);
      }} fechar={() => {
        sessionStorage.removeItem("ohana-guia-pendente");
        setGuia(false);
      }} /></Suspense>}
      {onda && (
        <div key={`onda-${onda}`} className="ondas-navegacao" aria-hidden="true"
          onAnimationEnd={event => {
            if (event.target === event.currentTarget) setOnda(undefined);
          }}>
          {[
            "M0 35 C52 35 74 9 124 9 S203 43 257 43 S326 20 400 20",
            "M0 25 C55 25 77 46 132 46 S208 11 271 11 S347 35 400 35",
            "M0 41 C54 41 83 17 144 17 S217 42 270 42 S345 10 400 10",
          ].map(crista => (
            <i key={crista}>
              <svg viewBox="0 0 400 64" preserveAspectRatio="none">
                <path d={crista + " V64 H0 Z"} fill="currentColor"/>
                <path d={crista} fill="none" stroke="#FFF5E2" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
              </svg>
            </i>
          ))}
        </div>
      )}
    </>
  );
}
