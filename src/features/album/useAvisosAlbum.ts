import { useCallback, useEffect, useRef, useState } from "react";
import { db } from "../acesso/client";

export type AvisoAlbum = {
  id: number;
  autor: string;
  vaga: number;
  posicao: number;
  arquivo: string | null;
  criado_em: string;
};

export function linkFoto(aviso?: AvisoAlbum) {
  return aviso ? `/album?familia=1&foto=${aviso.vaga}-${aviso.posicao}` : "/album?familia=1";
}

const limite = 50;

export function useAvisosAlbum(id: string) {
  const chave = "praia-avisos-" + id;
  const [lista, setLista] = useState<AvisoAlbum[]>([]);
  const [estado, setEstado] = useState<"carregando" | "pronto" | "erro">("carregando");
  const [toast, setToast] = useState<{ texto: string; destino: string; id?: number }>();
  const [limiteLido, setLimiteLido] = useState(() => Number(localStorage.getItem(chave)) || 0);
  const [lidos, setLidos] = useState<number[]>(() => {
    try {
      const dados: unknown = JSON.parse(localStorage.getItem(chave + "-itens") ?? "[]");
      return Array.isArray(dados) ? dados.filter(n => Number.isSafeInteger(n)) : [];
    } catch {
      return [];
    }
  });
  const cursor = useRef<number | null>(null);
  const consulta = useRef<AbortController | null>(null);

  const atualizar = useCallback(async () => {
    if (consulta.current || document.hidden) return;
    const controller = new AbortController();
    consulta.current = controller;
    const inicial = cursor.current === null;
    let maior = cursor.current ?? 0;
    let recentes: AvisoAlbum[] = [];
    let novas = 0;
    let houveMudanca = false;

    try {
      while (true) {
        let query = db.from("avisos_album")
          .select("id,autor,arquivo,vaga,posicao,criado_em")
          .order("id", { ascending: !inicial })
          .limit(limite)
          .retry(false)
          .abortSignal(controller.signal);
        if (!inicial) query = query.gt("id", maior);
        const { data, error } = await query;
        if (controller.signal.aborted) return;
        if (error) throw error;
        if (!data.length) break;
        houveMudanca = true;
        maior = Math.max(maior, ...data.map(a => a.id));
        const publicados = data.filter(a => a.arquivo);
        novas += publicados.length;
        recentes = [...recentes, ...publicados].sort((a, b) => b.id - a.id).slice(0, limite);
        if (inicial || data.length < limite) break;
      }
      cursor.current = maior;
      if (recentes.length) {
        setLista(anterior => {
          const porId = new Map([...anterior, ...recentes].map(a => [a.id, a]));
          return [...porId.values()].sort((a, b) => b.id - a.id).slice(0, limite);
        });
      }
      if (!inicial && houveMudanca) {
        const unica = novas === 1 ? recentes[0] : undefined;
        if (novas) setToast({
          texto: unica ? unica.autor + " adicionou uma foto." : novas + " fotos novas no álbum.",
          destino: linkFoto(unica),
          id: unica?.id,
        });
        window.dispatchEvent(new Event("album-atualizado"));
      }
      setEstado("pronto");
    } catch {
      if (!controller.signal.aborted) setEstado("erro");
    } finally {
      if (consulta.current === controller) consulta.current = null;
    }
  }, []);

  useEffect(() => {
    void atualizar();
    const timer = window.setInterval(atualizar, 15000);
    document.addEventListener("visibilitychange", atualizar);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", atualizar);
      consulta.current?.abort();
      consulta.current = null;
    };
  }, [atualizar]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(undefined), 7000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    localStorage.setItem(chave, String(limiteLido));
    localStorage.setItem(chave + "-itens", JSON.stringify(lidos));
  }, [chave, limiteLido, lidos]);

  function marcar(idAviso: number) {
    setLidos(atuais => idAviso <= limiteLido || atuais.includes(idAviso) ? atuais : [...atuais, idAviso]);
  }

  function marcarTodos() {
    const maior = lista[0]?.id ?? 0;
    setLimiteLido(atual => Math.max(atual, maior));
    setLidos(atuais => atuais.filter(idAviso => idAviso > maior));
  }

  return {
    lista, estado, toast, atualizar, marcar, marcarTodos,
    naoLido: (idAviso: number) => idAviso > limiteLido && !lidos.includes(idAviso),
    limparToast: () => setToast(undefined),
  };
}
