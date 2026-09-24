import type { ImagePickerAsset } from 'expo-image-picker';

/**
 * A foto escolhida, em base64, pronta pra subir.
 *
 * No APK o seletor já recorta em quadrado e comprime (`quality`), então não
 * há o que fazer. A versão web (`reduzirFoto.web.ts`) é quem trabalha.
 */
export async function reduzirFoto(foto: ImagePickerAsset): Promise<string | null> {
  return foto.base64 ?? null;
}
