import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Trophy } from "lucide-react";
import { db, type Pessoa } from "../acesso/client";
import { Rodada } from "./Rodada";

type Resultado = {
  id: string;
  jogo: string;
  titulo: string;
  criada_em: string;
  pontos: Record<number, number>;
  correcoes: {
    id: number;
    vaga: number;
    autor: string;
    anterior: number;
    novo: number;
    instante: string;
  }[];
};
export function classificar(pessoas: Pessoa[], rodadas: Resultado[], missoes: Record<number, number> = {}) {
  const lista = pessoas
    .map((p) => ({
      ...p,
      total: rodadas.reduce((s, r) => s + (r.pontos[p.vaga] ?? 0), missoes[p.vaga] ?? 0),
    }))
    .sort(
      (a, b) =>
        b.total - a.total ||
        a.nome.localeCompare(b.nome, "pt-BR") ||
        a.vaga - b.vaga,
    );
  return lista.map((p) => ({
    ...p,
    posicao: lista.findIndex((outro) => outro.total === p.total) + 1,
  }));
}

export function Ranking({
  pessoas,
  eu,
  fuso,
}: {
  pessoas: Pessoa[];
  eu: Pessoa | undefined;
  fuso: string;
}) {
  const [rows, setRows] = useState<Resultado[] | null>(null),
    [erro, setErro] = useState(""),
    [status, setStatus] = useState("");
  const [missoes, setMissoes] = useState<Record<number, number>>({});
  const [nova, setNova] = useState(() => new URLSearchParams(location.search).has("nova"));
  function voltarAoRanking() {
    history.replaceState(null, "", "/ranking");
    setNova(false);
  }
  const [edicao, setEdicao] = useState<{
    rodada: string;
    vaga: number;
    anterior: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [grupo, setGrupo] = useState(0);
  const [historico, setHistorico] = useState("");
  const ultimaLeitura = useRef<Resultado[] | null>(null);
  const [anteriorRows, setAnteriorRows] = useState<Resultado[]>([]);
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const n = ++seq.current;
    const [{ data, error }, bonus] = await Promise.all([
      db.rpc("historico_jogos"), db.rpc("pontos_das_missoes"),
    ]);
    if (n !== seq.current) return;
    if (!bonus.error) setMissoes(bonus.data ?? {});
    if (error) setErro("Não foi possível atualizar os resultados.");
    else {
      if (JSON.stringify(ultimaLeitura.current) !== JSON.stringify(data)) {
        setAnteriorRows(ultimaLeitura.current ?? data);
        ultimaLeitura.current = data;
      }
      setRows(data);
      setErro("");
    }
  }, []);
  useEffect(() => {
    void reload();
    const refresh = () => {
      if (!document.hidden) void reload();
    };
    const timer = window.setInterval(refresh, 20000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      seq.current++;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [reload]);
  const nome = (vaga: number) =>
    pessoas.find((p) => p.vaga === vaga)?.nome ?? "Participante";
  const data = (s: string) =>
    new Date(s).toLocaleString("pt-BR", {
      timeZone: fuso,
      dateStyle: "short",
      timeStyle: "short",
    });
  async function corrigir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!edicao) return;
    const novo = Number(new FormData(e.currentTarget).get("pontos"));
    setBusy(true);
    const { error } = await db.rpc("corrigir_pontos", {
      rodada: edicao.rodada,
      jogador: edicao.vaga,
      esperado: edicao.anterior,
      novo_valor: novo,
    });
    setBusy(false);
    setEdicao(null);
    await reload();
    setStatus(
      error
        ? "A correção não foi salva. Confira o resultado atual e tente de novo."
        : "Pontuação corrigida.",
    );
  }
  const inscritos = pessoas.filter((p) => p.usuario_id && p.avatar);
  const anterior = classificar(inscritos, anteriorRows, missoes);
  const porPagina = 4;
  const paginas = Math.ceil(inscritos.length / porPagina);
  const inicio = Math.max(0, Math.min(grupo, paginas - 1)) * porPagina;
  const rodadaAtual = rows?.find(r => r.id === historico) ?? rows?.[0];
  if (nova && eu?.vaga === 1)
    return (
      <Rodada
        pessoas={inscritos}
        jogos={[...new Set(rows?.map((r) => r.jogo))]}
        fechar={voltarAoRanking}
        salvo={() => {
          voltarAoRanking();
          setStatus("Rodada registrada.");
          void reload();
        }}
      />
    );
  return (
    <section className="ranking">
      <header className="folha-titulo placar-titulo">
        <div>
          <small>Jogos da família</small>
          <h1>Ranking dos jogos</h1>
          <p>{inscritos.length} de {pessoas.length} participantes no ranking</p>
        </div>
        <Trophy className="trofeu" size={40} aria-hidden="true" />
      </header>
      {erro && (
        <p role="alert">
          {erro} <button onClick={reload}>Tentar novamente</button>
        </p>
      )}
      <p role="status"><span key={status} className="ohana-revela">{status}</span></p>
      {rows === null ? (
        !erro && <p>Carregando resultados…</p>
      ) : (
        <>
          {rows.length === 0 && <p>O primeiro jogo ainda vai começar.</p>}
          {paginas > 1 && <label className="seletor-lista">Participantes
            <select aria-label="Participantes" value={inicio / porPagina} onChange={e => setGrupo(Number(e.target.value))}>
              {Array.from({length: paginas}, (_, i) => <option key={i} value={i}>
                {i * porPagina + 1} a {Math.min((i + 1) * porPagina, inscritos.length)} de {inscritos.length}
              </option>)}
            </select>
          </label>}
          <ol className="placar" aria-label="Classificação">
            {classificar(inscritos, rows, missoes).slice(inicio, inicio + porPagina).map((p) => (
              <li key={p.vaga + ":" + p.total + ":" + p.posicao}
                data-atualizado={anterior.some(a => a.vaga === p.vaga && (a.total !== p.total || a.posicao !== p.posicao))}
                data-lider={p.posicao === 1 && p.total > 0}>
                <b>{p.posicao}º</b>
                {p.avatar?<img className="avatar-ranking" src={p.avatar} alt={'Foto de '+p.nome}/>:<span className="avatar-ranking iniciais" aria-hidden="true">{p.nome.slice(0,1)}</span>}
                <strong>
                  <a href={"/perfil/" + p.vaga}>{p.nome}</a>
                  {p.vaga === eu?.vaga ? " · Você" : ""}
                </strong>
                <span className="pontos">{p.total} pts</span>
                {missoes[p.vaga] > 0 && <small className="ranking__bonus">+{missoes[p.vaga]} das missões</small>}
              </li>
            ))}
          </ol>
          {rows.length > 0 && <h2>Histórico de rodadas</h2>}
          {rows.length > 1 && <label className="seletor-lista">Rodada
            <select value={rodadaAtual?.id} onChange={e => { setHistorico(e.target.value); setEdicao(null); }}>
              {rows.map(r => <option key={r.id} value={r.id}>{r.jogo} · {r.titulo}</option>)}
            </select>
          </label>}
          {(rodadaAtual ? [rodadaAtual] : []).map((r) => (
            <details key={r.id}>
              <summary>
                {r.jogo} · {r.titulo} <span className="ohana-seta" aria-hidden="true">⌄</span>
              </summary>
              <small>{data(r.criada_em)}</small>
              {Object.entries(r.pontos).map(([k, valor]) => {
                const vaga = Number(k);
                return (
                  <div className="resultado" key={k}>
                    <p>
                      {nome(vaga)} · {valor} pts
                    </p>
                    {edicao?.rodada === r.id && edicao.vaga === vaga ? (
                      <form onSubmit={corrigir}>
                        <label>
                          Novo valor para {nome(vaga)}
                          <input
                            name="pontos"
                            required
                            type="number"
                            min="0"
                            max="2147483647"
                            step="1"
                            defaultValue={edicao.anterior}
                          />
                        </label>
                        <button disabled={busy}>Salvar correção</button>
                        <button
                          disabled={busy}
                          type="button"
                          onClick={() => setEdicao(null)}
                        >
                          Voltar
                        </button>
                      </form>
                    ) : (
                      eu?.vaga === 1 && (
                        <button
                          aria-label={"Corrigir pontos de " + nome(vaga)}
                          onClick={() =>
                            setEdicao({ rodada: r.id, vaga, anterior: valor })
                          }
                        >
                          Corrigir
                        </button>
                      )
                    )}
                  </div>
                );
              })}
              {r.correcoes.length > 0 && (
                <>
                  <h3>Correções</h3>
                  {r.correcoes.map((c) => (
                    <p key={c.id}>
                      {nome(c.vaga)} · {c.anterior} → {c.novo} pts
                      <br />
                      <small>
                        {pessoas.find((p) => p.usuario_id === c.autor)?.nome ??
                          "Organizador"}{" "}
                        · {data(c.instante)}
                      </small>
                    </p>
                  ))}
                </>
              )}
            </details>
          ))}
        </>
      )}
    </section>
  );
}
