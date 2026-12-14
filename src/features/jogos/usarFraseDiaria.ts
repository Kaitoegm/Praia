import { Temporal } from "@js-temporal/polyfill";
import { useCallback, useEffect, useRef, useState } from "react";
import { db, type Viagem } from "../acesso/client";

export type FraseDiaria = { dia: string; texto: string | null; autor: string | null; minha_vez: boolean; sorteado?: string; vaga_sorteada?: number; inscritos?: { vaga: number; nome: string }[] };

export function diaDaViagem(fuso: string) {
  return Temporal.Now.plainDateISO(fuso).toString();
}

export function usarFraseDiaria(viagem: Viagem | null) {
  const [frase, setFrase] = useState<FraseDiaria | null>(null);
  const seq = useRef(0);
  const atualizar = useCallback(async () => {
    if (!viagem || document.hidden) return;
    const n = ++seq.current;
    const dia = diaDaViagem(viagem.fuso);
    setFrase(atual => atual?.dia === dia ? atual : null);
    if (dia < viagem.inicio || dia > viagem.fim) {
      setFrase(null);
      return;
    }
    const { data, error } = await db.rpc("frase_do_dia");
    if (!error && seq.current === n) setFrase(data);
  }, [viagem]);

  useEffect(() => {
    void atualizar();
    const timer = window.setInterval(atualizar, 15000);
    window.addEventListener("focus", atualizar);
    document.addEventListener("visibilitychange", atualizar);
    return () => {
      seq.current++;
      window.clearInterval(timer);
      window.removeEventListener("focus", atualizar);
      document.removeEventListener("visibilitychange", atualizar);
    };
  }, [atualizar]);

  async function publicar(dia: string, texto: string) {
    const { data, error } = await db.rpc("publicar_frase_diaria", { frase_dia: dia, conteudo: texto });
    if (error) throw error;
    seq.current++;
    setFrase(data);
  }

  return { frase, publicar };
}
