import type { ReactNode } from "react";
import { Heart, MessageCircle, Share2, SmilePlus } from "lucide-react";
import type { Pessoa } from "../acesso/client";

// Card structure adapted from vibeX PostCard.tsx. See /licenses/vibex.txt.
export function Avatar({ pessoa }: { pessoa?: Pessoa }) {
  return pessoa?.avatar ? <img className="feed-avatar" src={pessoa.avatar} alt="" /> :
    <span className="feed-avatar">{pessoa?.nome[0] ?? "?"}</span>;
}

export function CabecalhoPublicacao({ id, pessoa, vaga, criadoEm }: {
  id: string; pessoa?: Pessoa; vaga: number; criadoEm: string;
}) {
  const perfil = "/perfil/" + vaga;
  return <header className="feed-post-cabecalho">
    <a href={perfil} className="feed-post-foto-perfil" aria-label={"Perfil de " + pessoa?.nome}><Avatar pessoa={pessoa} /></a>
    <div className="feed-post-identidade">
      <a href={perfil}>{pessoa?.nome ?? "Viajante"}</a>
      <a href={"/feed/" + id}>
        <time dateTime={criadoEm}>{new Date(criadoEm).toLocaleDateString("pt-BR", { day: "numeric", month: "short" })}</time>
      </a>
    </div>
  </header>;
}

export function RodapePublicacao({ reacao, total, comentarios, aberto, ocupado, reagir, abrirComentarios, compartilhar, children }: {
  reacao?: number; total: number; comentarios: number; aberto: boolean; ocupado: boolean;
  reagir: (valor: number) => void; abrirComentarios: () => void; compartilhar: () => void; children?: ReactNode;
}) {
  return <footer className="feed-post-rodape">
    <div className="feed-post-atalhos">
      <button type="button" aria-label="Foto linda" aria-pressed={reacao === 3} disabled={ocupado} onClick={() => reagir(3)} title="Foto linda">
        <Heart size={23} fill={reacao === 3 ? "currentColor" : "none"} aria-hidden="true" />
      </button>
      <button type="button" aria-label="Comentários" aria-expanded={aberto} onClick={abrirComentarios} title="Comentários">
        <MessageCircle size={23} aria-hidden="true" />
      </button>
      <details className="feed-reacoes-menu">
        <summary aria-label="Mais reações" title="Mais reações"><SmilePlus size={23} aria-hidden="true" /></summary>
        <div>
          <button type="button" disabled={ocupado} aria-pressed={reacao === 1} onClick={e => { reagir(1); e.currentTarget.closest("details")?.removeAttribute("open"); }}>😄 Me fez rir</button>
          <button type="button" disabled={ocupado} aria-pressed={reacao === 2} onClick={e => { reagir(2); e.currentTarget.closest("details")?.removeAttribute("open"); }}>✨ Que criativo</button>
        </div>
      </details>
      <button type="button" aria-label="Compartilhar publicação" className="feed-post-compartilhar" onClick={compartilhar} title="Compartilhar">
        <Share2 size={21} aria-hidden="true" />
      </button>
    </div>
    {total > 0 && <p className="feed-post-total">{total} {total === 1 ? "reação" : "reações"}</p>}
    {children}
    {comentarios > 0 && !aberto && <button className="feed-post-ver-comentarios" type="button" onClick={abrirComentarios}>
      {comentarios === 1 ? "Ver 1 comentário" : "Ver os " + comentarios + " comentários"}
    </button>}
  </footer>;
}
