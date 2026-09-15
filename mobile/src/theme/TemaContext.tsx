import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { PALETA_CLARA, PALETA_ESCURA, type Paleta } from './paletas';
import { getSettings, updateSettings } from '../data/api';
import type { Settings, Tema } from '../data/types';

interface Estado {
  paleta: Paleta;
  settings: Settings;
  /** Aplica na hora e persiste depois — a interface não espera a rede. */
  atualizar: (patch: Partial<Settings>) => void;
  recarregar: () => void;
}

const VAZIO: Settings = {
  monthlyBudget: 0,
  displayName: '',
  avatarUri: null,
  accentColor: null,
  theme: 'escuro',
};

const Ctx = createContext<Estado | null>(null);

// Uma fonte só de verdade pra aparência.
//
// Resolve dois problemas de uma vez:
//   1. a foto de perfil aparecia em umas telas e não em outras, porque cada
//      cabeçalho buscava as settings por conta própria e em momentos diferentes;
//   2. o tema claro, que precisa de uma paleta trocável pelo app inteiro.
export function TemaProvider({ children }: { children: React.ReactNode }) {
  const doSistema = useColorScheme();
  const [settings, setSettings] = useState<Settings>(VAZIO);

  const recarregar = useCallback(() => {
    getSettings()
      .then(setSettings)
      .catch(() => {});
  }, []);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  const atualizar = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => ({ ...s, ...patch }));
    updateSettings(patch).catch(() => {});
  }, []);

  const paleta = useMemo(() => {
    const escolha: Tema = settings.theme ?? 'escuro';
    if (escolha === 'auto') return doSistema === 'light' ? PALETA_CLARA : PALETA_ESCURA;
    return escolha === 'claro' ? PALETA_CLARA : PALETA_ESCURA;
  }, [settings.theme, doSistema]);

  return <Ctx.Provider value={{ paleta, settings, atualizar, recarregar }}>{children}</Ctx.Provider>;
}

export function useTema(): Estado {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTema precisa estar dentro de <TemaProvider>');
  return v;
}

/** Atalho pra quem só quer as cores. */
export function useCores(): Paleta {
  return useTema().paleta;
}
