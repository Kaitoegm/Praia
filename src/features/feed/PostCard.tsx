import { useState, type ReactNode } from "react";
import { EyeOff, Heart, MessageCircle, MoreHorizontal, Send, Share2, SmilePlus, Trash2 } from "lucide-react";
import type { Pessoa } from "../acesso/client";

export const REACOES = [
  { valor: 3, emoji: "❤️", label: "Foto linda" },
  { valor: 1, emoji: "😄", label: "Me fez rir" },
  { valor: 2, emoji: "✨", label: "Que criativo" },
  { valor: 4, emoji: "🔥", label: "Arrasou" },
  { valor: 5, emoji: "😍", label: "Amei demais" },
  { valor: 6, emoji: "👏", label: "Mandou bem" },
  { valor: 7, emoji: "🤩", label: "Incrível" },
  { valor: 8, emoji: "😂", label: "Chorei de rir" },
  { valor: 9, emoji: "🥳", label: "Vibe boa" },
  { valor: 10, emoji: "🌴", label: "Clima de praia" },
  { valor: 11, emoji: "🤯", label: "Chocado" },
  { valor: 12, emoji: "🥹", label: "Que lindo" },
] as const;

const reacaoPorValor = new Map<number, (typeof REACOES)[number]>(REACOES.map(r => [r.valor, r]));

// Card structure adapted from vibeX PostCard.tsx. See /licenses/vibex.txt.
export function Avatar({ pessoa }: { pessoa?: Pessoa }) {
  return pessoa?.avatar ? <img className="feed-avatar" src={pessoa.avatar} alt="" /> :
    <span className="feed-avatar">{pessoa?.nome[0] ?? "?"}</span>;
}

export function CabecalhoPublicacao({ id, pessoa, vaga, compartilhar, ocultar, apagar, ocupado }: {
  id: string;
  pessoa?: Pessoa;
  vaga: number;
  compartilhar?: () => void;
  ocultar?: () => void;
  apagar?: () => void;
  ocupado?: boolean;
}) {
  const perfil = "/perfil/" + vaga;
  return <header className="feed-post-cabecalho">
    <a href={perfil} className="feed-post-foto-perfil" aria-label={"Perfil de " + pessoa?.nome}><Avatar pessoa={pessoa} /></a>
    <div className="feed-post-identidade">
      <a href={perfil}>{pessoa?.nome ?? "Viajante"}</a>
    </div>
    <details className="feed-post-menu">
      <summary aria-label="Mais opções" title="Mais opções">
        <MoreHorizontal size={22} strokeWidth={1.8} aria-hidden="true" />
      </summary>
      <div className="feed-post-menu-lista">
        <a href={"/feed/" + id}>Ver publicação</a>
        {compartilhar && (
          <button type="button" onClick={e => { e.currentTarget.closest("details")?.removeAttribute("open"); compartilhar(); }}>
            <Share2 size={16} aria-hidden="true" /> Compartilhar
          </button>
        )}
        {ocultar && (
          <button type="button" disabled={ocupado} onClick={e => { e.currentTarget.closest("details")?.removeAttribute("open"); ocultar(); }}>
            <EyeOff size={16} aria-hidden="true" /> Ocultar publicação
          </button>
        )}
        {apagar && (
          <button type="button" className="feed-post-menu-perigo" disabled={ocupado} onClick={e => { e.currentTarget.closest("details")?.removeAttribute("open"); apagar(); }}>
            <Trash2 size={16} aria-hidden="true" /> Apagar publicação
          </button>
        )}
      </div>
    </details>
  </header>;
}

export function RodapePublicacao({ reacao, reacoes, pessoas, criadoEm, comentarios, aberto, ocupado, reagir, abrirComentarios, compartilhar, children }: {
  reacao?: number;
  reacoes: { autor: string; valor: number }[];
  pessoas: Pessoa[];
  criadoEm: string;
  comentarios: number;
  aberto: boolean;
  ocupado: boolean;
  reagir: (valor: number) => void;
  abrirComentarios: () => void;
  compartilhar: () => void;
  children?: ReactNode;
}) {
  const [mostrarQuem, setMostrarQuem] = useState(false);
  const nomeDoAutor = (id: string) => pessoas.find(p => p.usuario_id === id)?.nome ?? "Viajante";
  const contagem = new Map<number, string[]>();
  for (const r of reacoes) {
    const lista = contagem.get(r.valor) ?? [];
    lista.push(nomeDoAutor(r.autor));
    contagem.set(r.valor, lista);
  }
  const grupos = [...contagem.entries()]
    .map(([valor, nomes]) => ({ valor, nomes, meta: reacaoPorValor.get(valor) }))
    .filter((g): g is { valor: number; nomes: string[]; meta: (typeof REACOES)[number] } => Boolean(g.meta))
    .sort((a, b) => b.nomes.length - a.nomes.length);

  return <footer className="feed-post-rodape">
    <div className="feed-post-atalhos">
      <button type="button" aria-label="Foto linda" aria-pressed={reacao === 3} disabled={ocupado} onClick={() => reagir(3)} title="Foto linda">
        <Heart size={25} strokeWidth={1.75} fill={reacao === 3 ? "currentColor" : "none"} aria-hidden="true" />
      </button>
      <button type="button" aria-label="Comentários" aria-expanded={aberto} onClick={abrirComentarios} title="Comentários">
        <MessageCircle size={25} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <button type="button" aria-label="Compartilhar publicação" onClick={compartilhar} title="Compartilhar">
        <Send size={23} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <details className="feed-reacoes-menu">
        <summary aria-label="Mais reações" title="Mais reações"><SmilePlus size={23} strokeWidth={1.75} aria-hidden="true" /></summary>
        <div className="feed-reacoes-grade">
          {REACOES.map(item => (
            <button
              key={item.valor}
              type="button"
              disabled={ocupado}
              aria-pressed={reacao === item.valor}
              aria-label={item.label}
              title={item.label}
              onClick={e => { reagir(item.valor); e.currentTarget.closest("details")?.removeAttribute("open"); }}
            >
              <span aria-hidden="true">{item.emoji}</span>
            </button>
          ))}
        </div>
      </details>
    </div>
    {grupos.length > 0 && (
      <div className="feed-reacoes-resumo" aria-label="Reações da família">
        {grupos.map(({ valor, nomes, meta }) => (
          <button
            key={valor}
            type="button"
            className="feed-reacao-pill"
            aria-pressed={reacao === valor}
            disabled={ocupado}
            title={`${meta.label}: ${nomes.join(", ")}`}
            onClick={() => reagir(valor)}
          >
            <span aria-hidden="true">{meta.emoji}</span>
            <span>{nomes.length}</span>
          </button>
        ))}
        <button
          type="button"
          className="feed-reacoes-total-btn"
          aria-expanded={mostrarQuem}
          onClick={() => setMostrarQuem(v => !v)}
        >
          {reacoes.length} {reacoes.length === 1 ? "reação" : "reações"}
        </button>
      </div>
    )}
    {mostrarQuem && grupos.length > 0 && (
      <ul className="feed-reacoes-quem">
        {grupos.map(({ valor, nomes, meta }) => (
          <li key={valor}>
            <span aria-hidden="true">{meta.emoji}</span> {nomes.join(", ")}
          </li>
        ))}
      </ul>
    )}
    {children}
    <time className="feed-post-data" dateTime={criadoEm}>
      {new Date(criadoEm).toLocaleDateString("pt-BR", { day: "numeric", month: "short" })}
    </time>
    {comentarios > 0 && !aberto && <button className="feed-post-ver-comentarios" type="button" onClick={abrirComentarios}>
      {comentarios === 1 ? "Ver 1 comentário" : "Ver os " + comentarios + " comentários"}
    </button>}
  </footer>;
}
