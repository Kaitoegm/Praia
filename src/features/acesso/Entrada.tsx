import { CalendarDays, Camera, ChevronDown, Trophy, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { db } from "./client";
import { FotoPerfil } from "./FotoPerfil";
type Opcao = { vaga: number; nome: string; cadastrado: boolean; exigeSenha?: boolean };
export function Entrada({ primeiroPerfil }: { primeiroPerfil: (id: string) => void }) {
  const [lista, setLista] = useState<Opcao[]>([]),
    [vaga, setVaga] = useState(""),
    [foto, setFoto] = useState<File | null>(null),
    [aviso, setAviso] = useState(""),
    [busy, setBusy] = useState(false);
  const [listaAberta, setListaAberta] = useState(false);
  const [acesso, setAcesso] = useState(() => new URLSearchParams(location.hash.slice(1)).get("acesso"));
  useEffect(() => {
    function receberLink() {
      const token = new URLSearchParams(location.hash.slice(1)).get("acesso");
      if (token) { setAcesso(token); setAviso(""); }
    }
    window.addEventListener("hashchange", receberLink);
    return () => window.removeEventListener("hashchange", receberLink);
  }, []);
  async function abrirPerfil() {
    if (!acesso || busy) return;
    setBusy(true);
    try {
      const { error } = await db.auth.verifyOtp({ type: "magiclink", token_hash: acesso });
      if (error) throw error;
    } catch {
      setAviso("O link expirou ou já foi usado. Volte para a lista e selecione seu nome.");
    } finally {
      setBusy(false);
    }
  }
  const pessoa = lista.find((p) => String(p.vaga) === vaga);
  useEffect(() => {
    let ativa = true;
    async function carregar() {
      if (acesso) { history.replaceState(null, "", location.pathname + location.search); return; }
      const convite = new URLSearchParams(location.hash.slice(1)).get(
        "convite",
      );
      const r = await fetch("/api/perfil", {
        headers: convite ? { "x-convite": convite } : {},
      });
      if (!r.headers.get("content-type")?.includes("application/json"))
        throw Error("A lista de viajantes está indisponível no momento.");
      const dados = await r.json();
      if (!ativa) return;
      if (!r.ok) throw Error(dados.message);
      setLista(dados);
      if (convite)
        history.replaceState(null, "", location.pathname + location.search);
    }
    carregar().catch((e) => ativa && setAviso(e.message));
    return () => {
      ativa = false;
    };
  }, [acesso]);
  const [apresentada, setApresentada] = useState<number>();
  const [senhaJuan, setSenhaJuan] = useState("");
  async function entrar() {
    setBusy(true);
    setAviso("");
    try {
      if (foto && foto.size > 15 * 1024 * 1024)
        throw Error("Escolha uma foto de até 15 MB.");
      const r = await fetch("/api/perfil?vaga=" + vaga, {
        method: "POST",
        body: foto,
        headers: pessoa?.exigeSenha ? { "x-ohana-senha": senhaJuan.trim() } : {},
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.message);
      if (foto && ["/", "/entrar"].includes(location.pathname)) history.replaceState(null, "", "/album");
      if (data.primeiroPerfil) primeiroPerfil(data.primeiroPerfil);
      const auth = await db.auth.verifyOtp({
        type: "magiclink",
        token_hash: data.token_hash,
      });
      if (auth.error) throw Error("Não foi possível entrar. Tente novamente.");
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "Falha ao entrar.");
    } finally {
      setBusy(false);
    }
  }
  if (!acesso && pessoa && !pessoa.cadastrado && apresentada !== pessoa.vaga) {
    return <section className="primeira-entrada">
      <h1>Bem-vindo ao OHANA, {pessoa.nome}!</h1>
      <figure className="historia-marca">
        <img className="historia-marca-imagem" src="/ohana-inspiracao.webp" width="700" height="700"
          alt="Ilustração da marca OHANA com tucano, flor coral e onda turquesa" />
        <figcaption>
          <span><strong>Tucano</strong> O bico dá personalidade à marca.</span>
          <span><strong>Onda</strong> O mar lembra nossas férias na praia.</span>
          <span><strong>Ohana</strong> A família é a inspiração que une os dois.</span>
        </figcaption>
      </figure>
      <ul className="atalhos-primeira-entrada">
        <li><CalendarDays aria-hidden="true"/><strong>Agenda</strong><span>Horários da viagem</span></li>
        <li><Trophy aria-hidden="true"/><strong>Jogos</strong><span>Missões e ranking</span></li>
        <li><Camera aria-hidden="true"/><strong>Álbum</strong><span>9 fotos da sua cor</span></li>
      </ul>
      <p><strong>Os três primeiros colocados no ranking ganham um prêmio!</strong></p>
      <button className="botao-ohana" onClick={() => setApresentada(pessoa.vaga)}>Continuar</button>
      <button className="botao-ohana botao-ohana--secundario" onClick={() => setVaga("")}>Trocar nome</button>
    </section>;
  }
  return (
    <div className="entrada-viajante entrada-animada">
      <header className="capa-entrada">
        <h1><img src="/ohana-marca.webp" alt="OHANA" /></h1>
      </header>
      <section>
        {acesso ? <>
          <h2>Acessar meu perfil</h2>
          <button className="acao-perfil" disabled={busy} onClick={abrirPerfil}>Entrar neste celular</button>
          <button disabled={busy} onClick={() => { setAcesso(null); setAviso(""); }}>Voltar para a lista</button>
        </> : <>
        <h2>Quem é o viajante?</h2>
        <button type="button" className="viajantes-abrir" aria-expanded={listaAberta}
          aria-controls="lista-viajantes" disabled={busy || !lista.length}
          onClick={() => setListaAberta(aberta => !aberta)}>
          <UserRound size={18} aria-hidden="true"/>
          <span>{pessoa?.nome ?? "Selecione seu nome"}</span>
          <ChevronDown size={18} aria-hidden="true"/>
        </button>
        <ul id="lista-viajantes" className="viajantes-lista" hidden={!listaAberta}>
          {lista.map(p => (
            <li key={p.vaga}>
              <button type="button" aria-pressed={p.vaga === pessoa?.vaga}
                onClick={() => {
                  setVaga(String(p.vaga));
                  setListaAberta(false);
                  setFoto(null);
                  setSenhaJuan("");
                  setAviso("");
                }}>
                <span aria-hidden="true">{p.nome.slice(0,1)}</span>
                <strong>{p.nome}</strong>
              </button>
            </li>
          ))}
        </ul>
        {pessoa?.exigeSenha && <label>Senha do organizador
          <input type="password" inputMode="numeric" autoComplete="current-password" value={senhaJuan} onChange={e => setSenhaJuan(e.target.value)} />
        </label>}
        {pessoa && !pessoa.cadastrado && (
          <div className="ohana-revela" key={pessoa.vaga}>
            <h3>Sua foto de perfil</h3>
            <p>
              Ela aparece no seu perfil e ao lado dos seus pontos no ranking.
            </p>
            <FotoPerfil arquivo={foto} escolher={setFoto} />
          </div>
        )}
        {pessoa && (
          <button
            className="acao-perfil"
            disabled={busy || (pessoa.exigeSenha && !senhaJuan.trim()) || (!foto && !pessoa.cadastrado)}
            onClick={entrar}
          >
            {busy ? "Entrando…" : "Entrar na viagem"}
          </button>
        )}
        </>}
        <p role="status">{aviso}</p>
      </section>
    </div>
  );
}
