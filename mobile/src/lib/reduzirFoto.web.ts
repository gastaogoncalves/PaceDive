import type { ImagePickerAsset } from 'expo-image-picker';

// No navegador o seletor devolve o arquivo ORIGINAL: não recorta e ignora o
// `quality`. Uma foto de iPhone passa fácil de 3 MB, e o servidor recusa
// acima de ~1 MB — sem isto, trocar a foto pela web falharia sempre.
//
// Então o recorte e a compressão acontecem aqui, num canvas: quadrado do
// centro, 320 px de lado (a miniatura na tela tem 68), JPEG. Sai com poucas
// dezenas de KB.

const LADO = 320;

export async function reduzirFoto(foto: ImagePickerAsset): Promise<string | null> {
  const img = new Image();
  img.src = foto.uri;
  await img.decode();

  const menor = Math.min(img.naturalWidth, img.naturalHeight);
  if (!menor) return null;

  const canvas = document.createElement('canvas');
  canvas.width = LADO;
  canvas.height = LADO;
  const ctx = canvas.getContext('2d');
  if (!ctx) return foto.base64 ?? null;

  ctx.drawImage(
    img,
    (img.naturalWidth - menor) / 2,
    (img.naturalHeight - menor) / 2,
    menor,
    menor,
    0,
    0,
    LADO,
    LADO,
  );

  const endereco = canvas.toDataURL('image/jpeg', 0.8);
  return endereco.slice(endereco.indexOf(',') + 1);
}
