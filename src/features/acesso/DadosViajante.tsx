import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { db, type Pessoa } from "./client";
import { apiFotos } from "../album/fotos";
import { classificar } from "../jogos/Ranking";
import "./perfil.css";

export function DadosViajante({ vaga }: { vaga: number }) {
  const [pontos, setPontos] = useState<number>();
  const [cor, setCor] = useState<{ cor: string; amostra: string }>();

  useEffect(() => {
    let ativo = true;
    setPontos(undefined);
    setCor(undefined);
    void apiFotos<{ vaga: number; cor: string; amostra: string }[]>("?acao=capitulos-familia")
      .then(lista => { if (ativo) setCor(lista.find(item => item.vaga === vaga)); }).catch(() => {});
    void Promise.all([db.rpc("historico_jogos"), db.rpc("pontos_das_missoes")]).then(([jogos, missoes]) => {
      if (ativo && !jogos.error && !missoes.error) {
        const pessoa: Pessoa = { vaga, nome: "", usuario_id: null };
        setPontos(classificar([pessoa], jogos.data ?? [], missoes.data ?? {})[0].total);
      }
    });
    return () => { ativo = false; };
  }, [vaga]);

  return <div className="perfil-dados">
    {cor && <span className="feed-cor"><i style={{ backgroundColor: cor.amostra }} aria-hidden="true" />{cor.cor}</span>}
    {pontos !== undefined && <span><Trophy size={16} aria-hidden="true" /> {pontos} {pontos === 1 ? "ponto" : "pontos"}</span>}
  </div>;
}
