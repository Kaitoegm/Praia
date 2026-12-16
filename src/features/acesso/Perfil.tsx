import { DadosViajante } from "./DadosViajante";
import { BookOpen, Check, ChevronRight, Map, UsersRound } from "lucide-react";
import { useState, type MouseEvent } from "react";
import { db, type Pessoa } from "./client";
import { FotoPerfil } from "./FotoPerfil";
import "./perfil.css";
export function Perfil({
  pessoa,
  reload,
  abrirGuia,
  abrirAlbum,
  abrirAvisos,
}: {
  pessoa: Pessoa;
  abrirGuia: () => void;
  abrirAlbum: () => void;
  abrirAvisos: (origem: HTMLButtonElement) => void;
  reload: () => Promise<void>;
}) {
  const [foto, setFoto] = useState<File | null>(null),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState("");
  async function salvar() {
    if (busy) return;
    setBusy(true);
    try {
      if (!foto || foto.size > 15 * 1024 * 1024)
        throw Error("Escolha uma foto de até 15 MB.");
      const { data } = await db.auth.getSession();
      const r = await fetch("/api/perfil", {
        method: "POST",
        headers: { Authorization: "Bearer " + data.session?.access_token },
        body: foto,
      });
      if (!r.ok) throw Error((await r.json()).message);
      await reload();
      setFoto(null);
      setMsg("Foto de perfil atualizada.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  function irAoAlbum(e: MouseEvent<HTMLAnchorElement>) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    abrirAlbum();
  }

  async function trocarViajante() {
    if (busy) return;
    if (foto && !window.confirm("Trocar de viajante e descartar a foto de perfil selecionada?")) return;
    setBusy(true);
    try {
      const { error } = await db.auth.signOut({ scope: "local" });
      if (error) throw error;
      location.replace("/entrar");
    } catch {
      setMsg("Não foi possível trocar de viajante. Tente novamente.");
      setBusy(false);
    }
  }

  return (
    <section className="perfil-viajante" data-previsualizando={Boolean(foto)} aria-labelledby="nome-do-viajante">
      <div className="perfil-viajante__cartao">
        <FotoPerfil foto={pessoa.avatar} arquivo={foto} ocupado={busy} escolher={arquivo => {
            if (!arquivo.size || arquivo.size > 15 * 1024 * 1024) {
              setMsg("Escolha uma foto de até 15 MB.");
              return;
            }
            setFoto(arquivo);
            setMsg("");
          }}
          identidade={<div className="perfil-viajante__identidade">
            <small>Meu perfil</small>
            <h1 id="nome-do-viajante">{pessoa.nome}</h1>
            <DadosViajante vaga={pessoa.vaga} />
          </div>} />
        {foto && <div className="perfil-viajante__editar">
          <button className="acao-perfil" type="button" disabled={busy} onClick={salvar}>
            {busy ? "Salvando…" : "Salvar foto"}
          </button>
          <button type="button" disabled={busy} onClick={() => { setFoto(null); setMsg(""); }}>Cancelar</button>
        </div>}
        <p className="perfil-viajante__status" role="status">
          {msg === "Foto de perfil atualizada." && <Check size={17} aria-hidden="true" />}{msg}
        </p>
      </div>

      <div className="perfil-viajante__atalhos" role="group" aria-label="Atalhos do perfil">
        <a href="/album" onClick={irAoAlbum}>
          <span className="perfil-viajante__icone"><BookOpen size={20} aria-hidden="true" /></span>
          <span>Meu álbum</span>
          <ChevronRight size={17} aria-hidden="true" />
        </a>
        <button type="button" onClick={e => abrirAvisos(e.currentTarget)}>
          <span className="perfil-viajante__icone"><img src="/ohana-concha.webp" alt="" width="30" height="30" /></span>
          <span>Avisos no aparelho</span>
          <ChevronRight size={17} aria-hidden="true" />
        </button>
        <button type="button" onClick={abrirGuia}>
          <span className="perfil-viajante__icone"><Map size={20} aria-hidden="true" /></span>
          <span>Ver guia do tucano</span>
          <ChevronRight size={17} aria-hidden="true" />
        </button>
      </div>

      <button className="perfil-viajante__trocar" type="button" disabled={busy} onClick={trocarViajante}>
        <UsersRound size={17} aria-hidden="true" /> Trocar de viajante
      </button>
    </section>
  );
}
