import { useState, type ReactNode } from "react";
import { Heart, MessageCircle, Share2, SmilePlus, Trash2 } from "lucide-react";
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

export function CabecalhoPublicacao({ id, pessoa, vaga, criadoEm, apagar, ocupado }: {
  id: string; pessoa?: Pessoa; vaga: number; criadoEm: string; apagar?: () => void; ocupado?: boolean;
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
    {apagar && (
      <button
        type="button"
        className="feed-botao-icone feed-post-apagar"
        aria-label="Apagar publicação"
        title="Apagar publicação"
        disabled={ocupado}
        onClick={apagar}
      >
        <Trash2 size={17} aria-hidden="true" />
      </button>
    )}
  </header>;
}

export function RodapePublicacao({ reacao, reacoes, pessoas, comentarios, aberto, ocupado, reagir, abrirComentarios, compartilhar, children }: {
  reacao?: number;
  reacoes: { autor: string; valor: number }[];
  pessoas: Pessoa[];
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
        <Heart size={23} fill={reacao === 3 ? "currentColor" : "none"} aria-hidden="true" />
      </button>
      <button type="button" aria-label="Comentários" aria-expanded={aberto} onClick={abrirComentarios} title="Comentários">
        <MessageCircle size={23} aria-hidden="true" />
      </button>
      <details className="feed-reacoes-menu">
        <summary aria-label="Mais reações" title="Mais reações"><SmilePlus size={23} aria-hidden="true" /></summary>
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
      <button type="button" aria-label="Compartilhar publicação" className="feed-post-compartilhar" onClick={compartilhar} title="Compartilhar">
        <Share2 size={21} aria-hidden="true" />
      </button>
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
    {comentarios > 0 && !aberto && <button className="feed-post-ver-comentarios" type="button" onClick={abrirComentarios}>
      {comentarios === 1 ? "Ver 1 comentário" : "Ver os " + comentarios + " comentários"}
    </button>}
  </footer>;
}
