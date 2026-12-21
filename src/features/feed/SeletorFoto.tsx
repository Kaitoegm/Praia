import { useEffect, useRef, useState } from "react";
import { ImagePlus, Images, LoaderCircle, Move, X } from "lucide-react";
import { AjustarFoto } from "../album/AjustarFoto";
import { central, recortarArquivo, type Corte } from "../album/corte";

const tipos = ["image/jpeg", "image/png", "image/webp"];

const aspectos = [
  { id: "original", rotulo: "Original", proporcao: undefined },
  { id: "retrato", rotulo: "4:5", proporcao: 4 / 5 },
  { id: "quadrado", rotulo: "1:1", proporcao: 1 },
  { id: "paisagem", rotulo: "16:9", proporcao: 16 / 9 },
] as const;
type AspectoId = (typeof aspectos)[number]["id"];

export function SeletorFoto({ limite, ocupado, formato = "quadrado", enquadrar = false, aoAlterar }: {
  limite: number; ocupado: boolean; formato?: "quadrado" | "story";
  enquadrar?: boolean; aoAlterar?: (arquivo: File | null, ajustando: boolean) => void;
}) {
  const botao = useRef<HTMLButtonElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const [foto, setFoto] = useState<File>();
  const [previa, setPrevia] = useState("");
  const [erro, setErro] = useState("");
  const [corte, setCorte] = useState<Corte>(central);
  const [aspecto, setAspecto] = useState<AspectoId>("retrato");
  const [dimensoes, setDimensoes] = useState<{ largura: number; altura: number }>();
  const [ajustando, setAjustando] = useState(false);
  const [fotoFinal, setFotoFinal] = useState<File>();
  const [previaFinal, setPreviaFinal] = useState("");
  const [gerando, setGerando] = useState(false);

  useEffect(() => {
    if (!foto) { setPrevia(""); setDimensoes(undefined); return; }
    const url = URL.createObjectURL(foto);
    setPrevia(url);
    const imagem = new Image();
    imagem.onload = () => setDimensoes({ largura: imagem.naturalWidth, altura: imagem.naturalHeight });
    imagem.src = url;
    return () => URL.revokeObjectURL(url);
  }, [foto]);

  useEffect(() => {
    if (!fotoFinal) { setPreviaFinal(""); return; }
    const url = URL.createObjectURL(fotoFinal);
    setPreviaFinal(url);
    return () => URL.revokeObjectURL(url);
  }, [fotoFinal]);

  useEffect(() => {
    aoAlterar?.(fotoFinal ?? null, Boolean(enquadrar && foto && ajustando));
  }, [fotoFinal, ajustando, foto, enquadrar, aoAlterar]);

  const proporcao = aspecto === "original"
    ? (dimensoes ? dimensoes.largura / dimensoes.altura : undefined)
    : aspectos.find(item => item.id === aspecto)?.proporcao;

  function remover() {
    if (campo.current) campo.current.value = "";
    setFoto(undefined);
    setFotoFinal(undefined);
    setCorte(central);
    setAspecto("retrato");
    setAjustando(false);
    setErro("");
  }

  async function concluirAjuste() {
    if (!foto || proporcao === undefined) return;
    setGerando(true);
    setErro("");
    try {
      setFotoFinal(await recortarArquivo(foto, proporcao, corte));
      setAjustando(false);
    } catch {
      setErro("Não foi possível ajustar a foto. Tente outra ou recarregue a página.");
    } finally {
      setGerando(false);
    }
  }

  return <div className="feed-seletor" data-formato={formato}>
    <input ref={campo} className="feed-arquivo" type="file" name="foto" aria-label="Arquivo da foto"
      accept={tipos.join(",")} required disabled={ocupado} tabIndex={-1}
      onInvalid={evento => { evento.preventDefault(); setErro("Escolha uma foto para continuar."); botao.current?.focus(); }}
      onChange={evento => {
        const arquivo = evento.currentTarget.files?.[0];
        if (!arquivo) return;
        if (!tipos.includes(arquivo.type) || arquivo.size > limite * 1024 * 1024 || !arquivo.size) {
          evento.currentTarget.value = "";
          remover();
          setErro(`Escolha uma foto JPG, PNG ou WebP de até ${limite} MB.`);
        } else {
          setFoto(arquivo);
          setFotoFinal(undefined);
          setCorte(central);
          setAspecto("retrato");
          setDimensoes(undefined);
          setAjustando(enquadrar);
          setErro("");
        }
      }} />
    {foto && enquadrar && ajustando && previa && proporcao !== undefined && <div className="feed-enquadrar">
      <div className="feed-aspectos" role="group" aria-label="Proporção da foto">
        {aspectos.map(item => <button type="button" key={item.id} disabled={ocupado || gerando}
          aria-pressed={aspecto === item.id} onClick={() => { setAspecto(item.id); setCorte(central); }}>{item.rotulo}</button>)}
      </div>
      <p className="feed-enquadrar-dica">Arraste para mover · pinça ou controle para zoom</p>
      <AjustarFoto arquivo={foto} url={previa} proporcao={proporcao} corte={corte} alterar={setCorte} fechar={() => void concluirAjuste()} />
      {gerando && <p className="feed-aviso" role="status"><LoaderCircle className="feed-girando" size={16} /> Preparando a foto no tamanho do feed…</p>}
    </div>}
    {foto && previa && !(enquadrar && ajustando) && <figure className="feed-seletor-previa">
      <img src={enquadrar && previaFinal ? previaFinal : previa} alt="Prévia da foto selecionada" />
      <button type="button" aria-label="Remover foto selecionada" disabled={ocupado} onClick={remover}><X size={18} aria-hidden="true" /></button>
    </figure>}
    {foto && enquadrar && !ajustando && <button type="button" className="feed-acao-texto" disabled={ocupado} onClick={() => setAjustando(true)}>
      <Move size={17} aria-hidden="true" /> Ajustar enquadramento
    </button>}
    <button type="button" className="feed-seletor-botao" ref={botao} disabled={ocupado} onClick={() => campo.current?.click()}>
      {foto ? <Images size={20} aria-hidden="true" /> : <ImagePlus size={24} aria-hidden="true" />}
      <span><strong>{foto ? "Trocar foto" : "Escolher foto"}</strong>
        <small>{foto ? foto.name : `JPG, PNG ou WebP · até ${limite} MB`}</small>
      </span>
    </button>
    {erro && <p className="feed-aviso feed-aviso--erro" role="alert">{erro}</p>}
  </div>;
}
