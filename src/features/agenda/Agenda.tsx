import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Temporal } from "@js-temporal/polyfill";
import {
  BedDouble,
  CalendarDays,
  Camera,
  Car,
  ChevronRight,
  Clock3,
  Coffee,
  Compass,
  CupSoda,
  Flame,
  Gamepad2,
  IceCreamCone,
  MapPin,
  Moon,
  Music,
  Palmtree,
  PartyPopper,
  Plane,
  Ship,
  ShoppingBag,
  Sparkles,
  Sun,
  Sunset,
  Trash2,
  Trophy,
  Users,
  Utensils,
  Waves,
  Wine,
  X,
} from "lucide-react";
import { CarregamentoOhana } from "../acesso/CarregamentoOhana";
import { db, type Viagem } from "../acesso/client";
import "./agenda-cartoes.css";

type Atividade = {
  id: string;
  titulo: string;
  inicio: string;
  termino: string | null;
  local: string;
  observacao: string;
  cancelada: boolean;
};
const localDate = (instant: string, zone: string) =>
  Temporal.Instant.from(instant).toZonedDateTimeISO(zone).toPlainDateTime();
const dataHora = (iso: string, fuso: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: fuso,
  }).format(new Date(iso));
const hora = (iso: string, fuso: string) =>
  localDate(iso, fuso).toPlainTime().toString({ smallestUnit: "minute" });

const icones = [
  { nome: "Calendário", Icone: CalendarDays },
  { nome: "Praia", Icone: Palmtree },
  { nome: "Comida", Icone: Utensils },
  { nome: "Esporte", Icone: Trophy },
  { nome: "Foto", Icone: Camera },
  { nome: "Água", Icone: Waves },
  { nome: "Sol", Icone: Sun },
  { nome: "Pôr do sol", Icone: Sunset },
  { nome: "Música", Icone: Music },
  { nome: "Bebida", Icone: Wine },
  { nome: "Refrigerante", Icone: CupSoda },
  { nome: "Café", Icone: Coffee },
  { nome: "Sorvete", Icone: IceCreamCone },
  { nome: "Churrasco", Icone: Flame },
  { nome: "Passeio", Icone: Compass },
  { nome: "Carro", Icone: Car },
  { nome: "Barco", Icone: Ship },
  { nome: "Voo", Icone: Plane },
  { nome: "Compras", Icone: ShoppingBag },
  { nome: "Festa", Icone: PartyPopper },
  { nome: "Jogos", Icone: Gamepad2 },
  { nome: "Descanso", Icone: BedDouble },
  { nome: "Local", Icone: MapPin },
  { nome: "Noite", Icone: Moon },
  { nome: "Destaque", Icone: Sparkles },
  { nome: "Grupo", Icone: Users },
];

function AtividadeDetalhe({ atividade, fuso, icone, escolherIcone, fechar, editar, apagar }: {
  atividade: Atividade;
  fuso: string;
  icone: number;
  escolherIcone?: (valor: number) => void;
  fechar: () => void;
  editar?: () => void;
  apagar?: () => Promise<string | undefined>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [apagando, setApagando] = useState(false);
  const [aviso, setAviso] = useState("");
  useEffect(() => {
    const painel = dialog.current;
    painel?.showModal();
    return () => painel?.close();
  }, []);
  const Icone = icones[icone].Icone;

  async function confirmarExclusao() {
    if (!apagar) return;
    setAviso("");
    setApagando(true);
    const erro = await apagar();
    if (erro) {
      setAviso(erro);
      setApagando(false);
    }
  }

  return (
    <dialog className="agenda-detalhe" ref={dialog} aria-labelledby="titulo-atividade"
      onClose={e => { if (!e.currentTarget.open) fechar(); }}>
      <header>
        <span className="agenda-cartao__icone"><Icone size={21} aria-hidden="true" /></span>
        <h2 id="titulo-atividade">{atividade.titulo}</h2>
        <form method="dialog"><button aria-label="Fechar detalhes" autoFocus><X size={20} aria-hidden="true" /></button></form>
      </header>
      <dl>
        <dt>Início</dt><dd><time dateTime={atividade.inicio}>{dataHora(atividade.inicio, fuso)}</time></dd>
        {atividade.termino && <><dt>Término</dt><dd><time dateTime={atividade.termino}>{dataHora(atividade.termino, fuso)}</time></dd></>}
        {atividade.local && <><dt>Local</dt><dd>{atividade.local}</dd></>}
        {atividade.observacao && <><dt>Observação</dt><dd>{atividade.observacao}</dd></>}
      </dl>
      {atividade.cancelada && <p>Atividade cancelada.</p>}
      {escolherIcone && (
        <div>
          <label>Ícone neste aparelho
            <select value={icone} onChange={e => escolherIcone(Number(e.target.value))}>
              {icones.map(({ nome }, i) => <option key={nome} value={i}>{nome}</option>)}
            </select>
          </label>
          <div className="agenda-icones-grade" aria-label="Escolher ícone visualmente">
            {icones.map(({ nome, Icone: OpcaoIcone }, i) => (
              <button
                key={nome}
                type="button"
                title={nome}
                aria-label={nome}
                aria-pressed={icone === i}
                onClick={() => escolherIcone(i)}
              >
                <OpcaoIcone size={19} aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}
      {aviso && <p role="alert">{aviso}</p>}
      {(editar || apagar) && (
        <div className="agenda-detalhe__acoes">
          {editar && <button className="botao-ohana" type="button" disabled={apagando} onClick={editar}>Editar</button>}
          {apagar && (
            <button className="agenda-botao-apagar" type="button" disabled={apagando} onClick={confirmarExclusao}>
              <Trash2 size={17} aria-hidden="true" />
              {apagando ? "Apagando…" : "Apagar atividade"}
            </button>
          )}
        </div>
      )}
    </dialog>
  );
}

export function Agenda({ viagem, admin, aberturaInicial }: {
  viagem: Viagem;
  admin: boolean;
  aberturaInicial: boolean;
}) {
  const [rows, setRows] = useState<Atividade[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [erro, setErro] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [dia, setDia] = useState(() => {
    const today = Temporal.Now.plainDateISO(viagem.fuso).toString();
    return today < viagem.inicio
      ? viagem.inicio
      : today > viagem.fim
        ? viagem.fim
        : today;
  });
  const [editor, setEditor] = useState<Atividade | "nova" | null>(null);
  const [detalheId, setDetalheId] = useState<string>();
  const [preferencias, setPreferencias] = useState<Record<string, number>>({});
  const chaveIcone = (id: string) => "praia-icone-atividade-" + id;
  function iconeDaAtividade(id: string) {
    let valor = preferencias[id];
    if (valor === undefined) {
      try { valor = Number(localStorage.getItem(chaveIcone(id))); }
      catch { valor = 0; }
    }
    return icones[valor] ? valor : 0;
  }

  function salvarIcone(id: string, valor: number) {
    if (!icones[valor]) return;
    setPreferencias(atuais => ({ ...atuais, [id]: valor }));
    try { localStorage.setItem(chaveIcone(id), String(valor)); }
    catch { /* A escolha continua disponível durante a sessão. */ }
  }
  async function apagarAtividade(id: string): Promise<string | undefined> {
    if (!window.confirm("Apagar esta atividade permanentemente? Ela não aparecerá mais na agenda."))
      return;
    const r = await db
      .from("atividades")
      .delete()
      .eq("id", id)
      .select("id")
      .single();
    if (r.error) return "Não foi possível apagar. Tente novamente.";
    setPreferencias(atuais => {
      const proximas = { ...atuais };
      delete proximas[id];
      return proximas;
    });
    try { localStorage.removeItem(chaveIcone(id)); }
    catch { /* Ignora erro de armazenamento local. */ }
    setDetalheId(undefined);
    setEditor(null);
    await reload();
  }
  const request = useRef(0);
  const reload = useCallback(async () => {
    const n = ++request.current;
    const { data, error } = await db
      .from("atividades")
      .select("*")
      .eq("viagem_id", viagem.id)
      .order("inicio")
      .order("id");
    if (request.current !== n) return;
    setErro(Boolean(error));
    if (data) setRows(data);
    setLoaded(true);
    setNow(Date.now());
  }, [viagem.id]);
  useEffect(() => {
    void reload();
    const visible = () => {
      if (!document.hidden) void reload();
    };
    window.addEventListener("focus", visible);
    document.addEventListener("visibilitychange", visible);
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => {
      request.current++;
      clearInterval(timer);
      window.removeEventListener("focus", visible);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [reload]);
  const detalhe = rows.find(a => a.id === detalheId);
  const proxima = rows.find((a) => !a.cancelada && Date.parse(a.inicio) > now);
  const ProximoIcone = proxima ? icones[iconeDaAtividade(proxima.id)].Icone : Clock3;
  const lista = rows.filter(
    (a) => localDate(a.inicio, viagem.fuso).toPlainDate().toString() === dia,
  );
  const hoje = Temporal.Now.plainDateISO(viagem.fuso).toString();
  const days = [];
  const primeiroDia = Temporal.PlainDate.from(viagem.inicio);
  const duracao =
    primeiroDia.until(Temporal.PlainDate.from(viagem.fim)).days + 1;
  if (duracao <= 7)
    for (let i = 0; i < duracao; i++) days.push(primeiroDia.add({ days: i }));
  if (editor && admin)
    return (
      <Formulario
        key={editor === "nova" ? "nova" : editor.id}
        atividade={editor === "nova" ? null : editor}
        dia={dia}
        viagem={viagem}
        fechar={() => setEditor(null)}
        salvo={async (d) => {
          setDia(d);
          setEditor(null);
          await reload();
        }}
      />
    );
  return (
    <section className="agenda">
      <header className="folha-titulo">
        <div>
          <h1>Agenda da viagem</h1>
          <p>{duracao === 1 ? primeiroDia.toLocaleString("pt-BR", { day: "numeric", month: "long", year: "numeric" }) : <>{primeiroDia.toLocaleString("pt-BR", { day: "numeric", month: "short" })} — {Temporal.PlainDate.from(viagem.fim).toLocaleString("pt-BR", { day: "numeric", month: "short", year: "numeric" })}</>}</p>
        </div>
        <img src="/selo-orla.webp" width="64" height="66" alt="" />
      </header>
      {erro && (
        <p role="alert">
          Não foi possível atualizar a agenda.{" "}
          <button onClick={reload}>Tentar novamente</button>
        </p>
      )}
      {!loaded ? (
        !erro && (aberturaInicial ? <CarregamentoOhana /> : <p role="status">Carregando atividades…</p>)
      ) : (
        <>
          {duracao > 7 ? (
            <label>
              Dia da viagem
              <input
                type="date"
                min={viagem.inicio}
                max={viagem.fim}
                value={dia}
                onChange={(e) => {
                  if (e.target.validity.valid && e.target.value)
                    setDia(e.target.value);
                }}
              />
            </label>
          ) : (
            <div className="agenda-dias" aria-label="Dias da viagem">
              {days.map((d) => (
                <button
                  key={d.toString()}
                  aria-label={d.toLocaleString("pt-BR", {
                    day: "numeric",
                    month: "long",
                  })}
                  aria-current={d.toString() === hoje ? "date" : undefined}
                  aria-pressed={d.toString() === dia}
                  onClick={() => setDia(d.toString())}
                >
                  {d.toLocaleString("pt-BR", { weekday: "short" })}
                  <strong>{d.day}</strong>
                  {d.toString() === hoje && <small aria-hidden="true">Hoje</small>}
                </button>
              ))}
            </div>
          )}
          {proxima && !lista.some(a => a.id === proxima.id) && (
            <button className="proxima agenda-cartao" type="button" aria-haspopup="dialog" onClick={() => setDetalheId(proxima.id)}>
              <span className="agenda-cartao__icone"><ProximoIcone size={20} aria-hidden="true" /></span>
              <span className="agenda-cartao__texto">
                <small>Próxima atividade</small>
                <strong>{proxima.titulo}</strong>
                <time dateTime={proxima.inicio}>{dataHora(proxima.inicio, viagem.fuso)}</time>
              </span>
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          )}
          {lista.length === 0 ? (
            <p className="empty">Dia livre na praia.</p>
          ) : (
            <div className="agenda-cartoes">
              {lista.map(a => {
                const Icone = icones[iconeDaAtividade(a.id)].Icone;
                return <article key={a.id} className={a.id === proxima?.id ? "agenda-cartao-item proxima" : "agenda-cartao-item"} data-cancelada={a.cancelada}>
                  <button className="agenda-cartao" type="button" aria-haspopup="dialog" onClick={() => setDetalheId(a.id)}>
                    <span className="agenda-cartao__icone"><Icone size={20} aria-hidden="true" /></span>
                    <span className="agenda-cartao__texto">
                      <strong>{a.titulo}</strong>
                      <span><time dateTime={a.inicio}>{hora(a.inicio, viagem.fuso)}</time>{a.cancelada && " · Cancelada"}</span>
                    </span>
                    <ChevronRight size={17} aria-hidden="true" />
                  </button>
                </article>;
              })}
            </div>
          )}
          {detalhe && <AtividadeDetalhe key={detalhe.id} atividade={detalhe} fuso={viagem.fuso}
            icone={iconeDaAtividade(detalhe.id)} escolherIcone={admin ? valor => salvarIcone(detalhe.id, valor) : undefined}
            fechar={() => setDetalheId(undefined)} editar={admin && !detalhe.cancelada ? () => {
              setDetalheId(undefined);
              setEditor(detalhe);
            } : undefined} apagar={admin ? () => apagarAtividade(detalhe.id) : undefined} />}
          {admin && (
            <button className="botao-ohana" onClick={() => setEditor("nova")}>
              Adicionar atividade
            </button>
          )}
        </>
      )}
    </section>
  );
}

function Formulario({
  atividade: a,
  dia,
  viagem: v,
  fechar,
  salvo,
}: {
  atividade: Atividade | null;
  dia: string;
  viagem: Viagem;
  fechar: () => void;
  salvo: (dia: string) => Promise<void>;
}) {
  const [id] = useState(() => a?.id ?? crypto.randomUUID());
  const [aviso, setAviso] = useState(""),
    [busy, setBusy] = useState(false);
  const value = (iso: string) =>
    localDate(iso, v.fuso).toString({ smallestUnit: "minute" });
  async function gravar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const get = (k: string) => String(fields.get(k) ?? "").trim();
    const inicio = get("inicio"),
      fim = get("termino"),
      titulo = get("titulo");
    setBusy(true);
    try {
      const instante = (s: string) =>
        Temporal.PlainDateTime.from(s)
          .toZonedDateTime(v.fuso, { disambiguation: "reject" })
          .toInstant()
          .toString();
      const dados = {
        titulo,
        inicio: instante(inicio),
        termino: fim ? instante(fim) : null,
        local: get("local"),
        observacao: get("observacao"),
      };
      if (!titulo) throw Error("Preencha o título.");
      if (
        dados.termino &&
        Date.parse(dados.termino) <= Date.parse(dados.inicio)
      )
        throw Error("O término deve ser posterior ao início.");
      const tabela = db.from("atividades");
      const r = await (
        a
          ? tabela.update(dados).eq("id", id).eq("cancelada", false)
          : tabela.insert({ ...dados, id, viagem_id: v.id })
      )
        .select("id")
        .single();
      if (r.error)
        throw Error(
          "Não foi possível salvar. Confira os dados e atualize a agenda.",
        );
      await salvo(inicio.slice(0, 10));
    } catch (err) {
      setAviso(
        err instanceof RangeError
          ? "Horário inválido no fuso do destino."
          : err instanceof Error
            ? err.message
            : "Falha ao salvar.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function cancelar() {
    if (!window.confirm("Cancelar esta atividade e mantê-la no histórico?"))
      return;
    setBusy(true);
    const r = await db
      .from("atividades")
      .update({ cancelada: true })
      .eq("id", id)
      .select("id")
      .single();
    if (r.error) setAviso("Não foi possível cancelar. Tente novamente.");
    else await salvo(dia);
    setBusy(false);
  }
  async function apagar() {
    if (!window.confirm("Apagar esta atividade permanentemente? Ela não aparecerá mais na agenda."))
      return;
    setBusy(true);
    const r = await db
      .from("atividades")
      .delete()
      .eq("id", id)
      .select("id")
      .single();
    if (r.error) setAviso("Não foi possível apagar. Tente novamente.");
    else {
      try { localStorage.removeItem("praia-icone-atividade-" + id); }
      catch { /* Ignora erro de armazenamento local. */ }
      await salvo(dia);
    }
    setBusy(false);
  }
  return (
    <section>
      <h2>{a ? "Editar atividade" : "Adicionar atividade"}</h2>
      <p>Horários no fuso {v.fuso}.</p>
      <form onSubmit={gravar}>
        <label>
          Título
          <input name="titulo" required defaultValue={a?.titulo} />
        </label>
        <label>
          Início
          <input
            type="datetime-local"
            name="inicio"
            required
            min={v.inicio + "T00:00"}
            max={v.fim + "T23:59"}
            defaultValue={a ? value(a.inicio) : dia + "T09:00"}
          />
        </label>
        <label>
          Término (opcional)
          <input
            type="datetime-local"
            name="termino"
            defaultValue={a?.termino ? value(a.termino) : ""}
          />
        </label>
        <label>
          Local
          <input name="local" defaultValue={a?.local} />
        </label>
        <label>
          Observação
          <textarea name="observacao" defaultValue={a?.observacao} />
        </label>
        {aviso && <p role="alert">{aviso}</p>}
        <button disabled={busy}>{busy ? "Salvando…" : "Salvar atividade"}</button>
        <button disabled={busy} type="button" onClick={fechar}>
          Voltar à agenda
        </button>
        {a && (
          <>
            <button disabled={busy} type="button" onClick={cancelar}>
              Cancelar atividade
            </button>
            <button className="agenda-botao-apagar" disabled={busy} type="button" onClick={apagar}>
              <Trash2 size={17} aria-hidden="true" />
              Apagar atividade
            </button>
          </>
        )}
      </form>
    </section>
  );
}
