import { useEffect, useId, useRef, useState } from "react";
import { ChartNoAxesColumn, Image, LoaderCircle, Plus, Send, X } from "lucide-react";
import { SeletorFoto } from "./SeletorFoto";

export type TipoPublicacao = "foto" | "enquete";

export function CriarPublicacao({ fechar, publicar }: {
  fechar: () => void; publicar: (tipo: TipoPublicacao, dados: FormData) => Promise<void>;
}) {
  const [tipo, setTipo] = useState<TipoPublicacao>("foto");
  const [opcoes, setOpcoes] = useState(2);
  const [ocupado, setOcupado] = useState(false);
  const [fotoAjustada, setFotoAjustada] = useState<File | null>(null);
  const [ajustandoFoto, setAjustandoFoto] = useState(false);
  const [erro, setErro] = useState("");
  const painel = useRef<HTMLDialogElement>(null);
  const titulo = useId();

  useEffect(() => {
    const dialogo = painel.current;
    dialogo?.showModal();
    return () => dialogo?.close();
  }, []);

  return <dialog ref={painel} className="feed-folha" aria-labelledby={titulo}
    onCancel={evento => { evento.preventDefault(); if (!ocupado) fechar(); }}>
    <header className="feed-folha-topo">
      <h2 id={titulo}>Nova publicação</h2>
      <button type="button" className="feed-botao-icone" aria-label="Fechar publicação" onClick={fechar} disabled={ocupado}><X size={22} /></button>
    </header>
    <form className="feed-form feed-criar" onSubmit={async evento => {
      evento.preventDefault();
      const dados = new FormData(evento.currentTarget);
      if (tipo === "foto" && fotoAjustada) dados.set("foto", fotoAjustada);
      setOcupado(true);
      setErro("");
      try { await publicar(tipo, dados); }
      catch (falha) { setErro(falha instanceof Error ? falha.message : "Não foi possível publicar. Tente novamente."); }
      finally { setOcupado(false); }
    }}>
      <div className="feed-segmentos" role="group" aria-label="Tipo de publicação">
        <button type="button" aria-pressed={tipo === "foto"} disabled={ocupado} onClick={() => { setTipo("foto"); setErro(""); }}><Image size={18} /> Foto</button>
        <button type="button" aria-pressed={tipo === "enquete"} disabled={ocupado} onClick={() => { setTipo("enquete"); setErro(""); }}><ChartNoAxesColumn size={18} /> Enquete</button>
      </div>
      <fieldset hidden={tipo !== "foto"} disabled={tipo !== "foto" || ocupado}>
        <SeletorFoto limite={15} ocupado={ocupado} enquadrar aoAlterar={(arquivo, ajustando) => { setFotoAjustada(arquivo); setAjustandoFoto(ajustando); }} />
        <label>Legenda<textarea name="texto" maxLength={500} placeholder="Conte um pouco desse momento…" rows={3} /></label>
      </fieldset>
      <fieldset hidden={tipo !== "enquete"} disabled={tipo !== "enquete" || ocupado}>
        <label>Pergunta<textarea name="texto" maxLength={500} placeholder="O que a família vai escolher?" rows={2} required /></label>
        {Array.from({ length: opcoes }, (_, indice) => <div className="feed-opcao-editar" key={indice}>
          <label>Opção {indice + 1}<input name="opcao" maxLength={100} placeholder="Digite uma opção" required /></label>
          {indice >= 2 && indice === opcoes - 1 && <button type="button" className="feed-botao-icone" aria-label={"Remover opção " + (indice + 1)} onClick={() => setOpcoes(opcoes - 1)}><X size={17} /></button>}
        </div>)}
        {opcoes < 4 && <button type="button" className="feed-acao-texto" onClick={() => setOpcoes(opcoes + 1)}><Plus size={17} /> Adicionar opção</button>}
      </fieldset>
      {erro && <p className="feed-aviso feed-aviso--erro" role="alert">{erro}</p>}
      <footer className="feed-folha-rodape">
        <button className="feed-primario" disabled={ocupado || (tipo === "foto" && ajustandoFoto)}>{ocupado ? <LoaderCircle className="feed-girando" size={18} /> : <Send size={17} />}
          {ocupado ? "Publicando…" : tipo === "foto" && ajustandoFoto ? "Conclua o ajuste da foto" : tipo === "foto" ? "Publicar foto" : "Publicar enquete"}
        </button>
      </footer>
    </form>
  </dialog>;
}
