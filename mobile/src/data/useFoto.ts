import { useEffect, useState } from 'react';
import { fotoDePerfil } from './avatar';

/**
 * O caminho local da foto de perfil, buscando do servidor quando falta.
 *
 * As telas não desenham mais o que está gravado em `avatarUri` — ele virou um
 * marcador ('servidor'), e não um caminho. Quem sabe onde a imagem está é este
 * gancho: procura no cache, baixa se não achar, e devolve um `file://` que o
 * componente de imagem entende.
 *
 * `marcador` entra como dependência pra foto trocada aparecer na hora: quando
 * ele muda de null pra 'servidor' (ou ganha um carimbo de tempo), a busca roda
 * de novo.
 */
export function useFotoDePerfil(marcador: string | null | undefined): string | null {
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    if (!marcador) {
      setUri(null);
      return;
    }

    // A tela pode desmontar antes de a busca terminar — sem esta guarda, o
    // React reclama de atualizar estado em componente que já saiu.
    let vivo = true;
    fotoDePerfil().then((encontrada) => {
      if (vivo) setUri(encontrada);
    });
    return () => {
      vivo = false;
    };
  }, [marcador]);

  return uri;
}
