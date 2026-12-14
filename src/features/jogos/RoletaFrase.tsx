import { useEffect, useRef, useState } from "react";
import type { Wheel } from "../../vendor/spin-wheel/spin-wheel.js";
import type { FraseDiaria } from "./usarFraseDiaria";
import "../acesso/roleta.css";

export function RoletaFrase({ frase, fechar }: { frase: FraseDiaria; fechar: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const disco = useRef<HTMLDivElement>(null);
  const [revelada, setRevelada] = useState(false);
  const inscricoes = JSON.stringify(frase.inscritos);
  const { dia, vaga_sorteada, sorteado } = frase;
  useEffect(() => {
    const painel = modal.current;
    painel?.showModal();
    return () => painel?.close();
  }, []);
  useEffect(() => {
    let ativa = true;
    let roda: Wheel | undefined;
    const inscritos: NonNullable<FraseDiaria["inscritos"]> = JSON.parse(inscricoes ?? "[]") ?? [];
    const vencedora = inscritos.findIndex(p => p.vaga === vaga_sorteada);
    const terminar = () => {
      if (!ativa) return;
      setRevelada(true);
    };
    if (vencedora < 0 || inscritos.length < 2 ||
      matchMedia("(prefers-reduced-motion: reduce)").matches) {
      terminar();
      return;
    }
    import("../../vendor/spin-wheel/spin-wheel.js").then(({Wheel}) => {
      if (!ativa || !disco.current) return;
      roda = new Wheel(disco.current, {
        items:inscritos.map((p,i) => ({label:p.nome, backgroundColor:["#b8e3d7","#ffd59a","#ffd1c6"][i%3], labelColor:"#193954"})),
        isInteractive:false, radius:.96, lineColor:"#fff5df", borderColor:"#193954", lineWidth:1, borderWidth:2, itemLabelFont:"Barlow, sans-serif",
        pixelRatio:Math.min(devicePixelRatio || 1, 2), onRest:terminar,
      });
      roda.spinToItem(vencedora, 2200, true, 3);
    }).catch(terminar);
    return () => { ativa = false; roda?.remove(); };
  }, [dia, inscricoes, vaga_sorteada]);

  if (!sorteado) return null;
  return <dialog ref={modal} className="roleta-frase-modal sorteio-entrada" aria-labelledby="titulo-roleta-frase"
    onCancel={evento => { evento.preventDefault(); setRevelada(true); }}>
    <h2 id="titulo-roleta-frase">Roleta da frase do dia</h2>
    <div className="sorteio-disco" aria-hidden="true" hidden={revelada}>
      <div className="sorteio-canvas" ref={disco}/>
      <img className="sorteio-selo" src="/ohana-roleta.webp" width="240" height="240" alt=""/>
    </div>
    <p aria-live="polite">{revelada ? sorteado + " escolhe a frase de hoje." : "Girando a roleta…"}</p>
    <button type="button" onClick={revelada ? fechar : () => setRevelada(true)}>
      {revelada ? "Continuar" : "Ver resultado"}
    </button>
  </dialog>;
}
