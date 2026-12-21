export type Corte = { x: number; y: number; zoom: number };
export const central: Corte = { x: .5, y: .5, zoom: 1 };

export type Regiao = { esquerda: number; topo: number; largura: number; altura: number };

// Mesma matemática do servidor (server/imagens.mjs): recorte base pela proporção, dividido pelo zoom.
export function regiaoCorte(larguraFonte: number, alturaFonte: number, proporcao: number, { x, y, zoom }: Corte): Regiao {
  const zoomSeguro = Math.min(4, Math.max(1, zoom || 1));
  const larguraBase = Math.min(larguraFonte, alturaFonte * proporcao);
  const largura = Math.max(1, Math.round(larguraBase / zoomSeguro));
  const altura = Math.max(1, Math.min(alturaFonte, Math.round(largura / proporcao)));
  const larguraFinal = Math.max(1, Math.min(larguraFonte, Math.round(altura * proporcao)));
  const limitar = (v: number) => Math.min(1, Math.max(0, v));
  return {
    esquerda: Math.round((larguraFonte - larguraFinal) * limitar(x)),
    topo: Math.round((alturaFonte - altura) * limitar(y)),
    largura: larguraFinal,
    altura,
  };
}

// Recorta no aparelho (respeitando EXIF) e devolve JPEG de até 2048 px no maior lado, como o servidor do álbum.
export async function recortarArquivo(arquivo: File, proporcao: number, corte: Corte): Promise<File> {
  let fonte: ImageBitmap | HTMLImageElement | null = null;
  let url = "";
  try {
    fonte = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  } catch {
    url = URL.createObjectURL(arquivo);
    fonte = await new Promise<HTMLImageElement>((resolve, rejeitar) => {
      const imagem = new Image();
      imagem.onload = () => resolve(imagem);
      imagem.onerror = rejeitar;
      imagem.src = url;
    });
  }
  try {
    const larguraFonte = fonte instanceof HTMLImageElement ? fonte.naturalWidth : fonte.width;
    const alturaFonte = fonte instanceof HTMLImageElement ? fonte.naturalHeight : fonte.height;
    const { esquerda, topo, largura, altura } = regiaoCorte(larguraFonte, alturaFonte, proporcao, corte);
    const escala = Math.min(1, 2048 / Math.max(largura, altura));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(largura * escala));
    canvas.height = Math.max(1, Math.round(altura * escala));
    const contexto = canvas.getContext("2d");
    if (!contexto) throw Error("Não foi possível ajustar a foto.");
    contexto.fillStyle = "#fff";
    contexto.fillRect(0, 0, canvas.width, canvas.height);
    contexto.drawImage(fonte as CanvasImageSource, esquerda, topo, largura, altura, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.86));
    if (!blob) throw Error("Não foi possível ajustar a foto.");
    return new File([blob], "foto-feed.jpg", { type: "image/jpeg" });
  } finally {
    if (url) URL.revokeObjectURL(url);
    if (fonte instanceof ImageBitmap) fonte.close();
  }
}
