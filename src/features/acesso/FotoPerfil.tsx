import { useEffect, useState, type ReactNode } from "react";
import { Camera, Image as Galeria, UserRound } from "lucide-react";
export function FotoPerfil({
  foto,
  arquivo,
  escolher,
  identidade,
  ocupado = false,
}: {
  foto?: string | null;
  arquivo: File | null;
  escolher: (f: File) => void;
  identidade?: ReactNode;
  ocupado?: boolean;
}) {
  const [falhou, setFalhou] = useState<string>();
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!arquivo) {
      setUrl("");
      return;
    }
    const s = URL.createObjectURL(arquivo);
    setUrl(s);
    const imagem = url || foto;
  return () => URL.revokeObjectURL(s);
  }, [arquivo]);
  const imagem = url || foto;
  return (
    <div className="retrato">
      <div className="rosto">
        {imagem && imagem !== falhou ? (
          <img
            alt="Foto de perfil"
            src={imagem}
            onError={() => setFalhou(imagem)}
          />
        ) : (
          <UserRound size={42} />
        )}
      </div>
      {identidade}
      {arquivo && <small>{arquivo.name}</small>}
      <div className="escolha-foto">
        {[true, false].map((camera) => (
          <label key={String(camera)}>
            {camera ? <Camera size={17} /> : <Galeria size={17} />}
            {camera ? "Tirar foto" : "Escolher da galeria"}
            <input
              aria-label={camera ? "Tirar foto" : "Escolher da galeria"}
              type="file"
              disabled={ocupado}
              capture={camera ? "user" : undefined}
              accept="image/*,.heic,.heif"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) escolher(f);
                e.target.value = "";
              }}
            />
          </label>
        ))}
      </div>
    </div>
  );
}
