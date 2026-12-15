import { useEffect, useRef, useState } from "react";
import { ImagePlus, Images, X } from "lucide-react";

const tipos = ["image/jpeg", "image/png", "image/webp"];

export function SeletorFoto({ limite, ocupado, formato = "quadrado" }: {
  limite: number; ocupado: boolean; formato?: "quadrado" | "story";
}) {
  const botao = useRef<HTMLButtonElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const [foto, setFoto] = useState<File>();
  const [previa, setPrevia] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!foto) { setPrevia(""); return; }
    const url = URL.createObjectURL(foto);
    setPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [foto]);

  return <div className="feed-seletor" data-formato={formato}>
    <input ref={campo} className="feed-arquivo" type="file" name="foto" aria-label="Arquivo da foto"
      accept={tipos.join(",")} required disabled={ocupado} tabIndex={-1}
      onInvalid={evento => { evento.preventDefault(); setErro("Escolha uma foto para continuar."); botao.current?.focus(); }}
      onChange={evento => {
        const arquivo = evento.currentTarget.files?.[0];
        if (!arquivo) return;
        if (!tipos.includes(arquivo.type) || arquivo.size > limite * 1024 * 1024 || !arquivo.size) {
          evento.currentTarget.value = "";
          setFoto(undefined);
          setErro(`Escolha uma foto JPG, PNG ou WebP de até ${limite} MB.`);
        } else {
          setFoto(arquivo);
          setErro("");
        }
      }} />
    {foto && previa && <figure className="feed-seletor-previa">
      <img src={previa} alt="Prévia da foto selecionada" />
      <button type="button" aria-label="Remover foto selecionada" disabled={ocupado} onClick={() => {
        if (campo.current) campo.current.value = "";
        setFoto(undefined);
        setErro("");
      }}><X size={18} aria-hidden="true" /></button>
    </figure>}
    <button type="button" className="feed-seletor-botao" ref={botao} disabled={ocupado} onClick={() => campo.current?.click()}>
      {foto ? <Images size={20} aria-hidden="true" /> : <ImagePlus size={24} aria-hidden="true" />}
      <span><strong>{foto ? "Trocar foto" : "Escolher foto"}</strong>
        <small>{foto ? foto.name : `JPG, PNG ou WebP · até ${limite} MB`}</small>
      </span>
    </button>
    {erro && <p className="feed-aviso feed-aviso--erro" role="alert">{erro}</p>}
  </div>;
}
