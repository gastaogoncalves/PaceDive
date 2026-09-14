import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as api from './api';
import { carregarSessao, limparSessao, salvarSessao } from './session';
import type { Profile } from './types';

interface AuthState {
  profile: Profile | null;
  carregando: boolean;
  entrar: (name: string, password: string) => Promise<void>;
  criar: (name: string, password: string) => Promise<void>;
  sair: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [carregando, setCarregando] = useState(true);

  // Restaura a sessão no boot pra não pedir senha toda vez que abre o app.
  useEffect(() => {
    (async () => {
      const s = await carregarSessao();
      if (s) setProfile(s.profile);
      setCarregando(false);
    })();
  }, []);

  const entrar = useCallback(async (name: string, password: string) => {
    const { token, profile: p } = await api.login(name, password);
    await salvarSessao(token, p);
    setProfile(p);
  }, []);

  // Cria e já entra — evita fazer você digitar a senha duas vezes seguidas.
  const criar = useCallback(
    async (name: string, password: string) => {
      await api.createProfile(name, password);
      await entrar(name, password);
    },
    [entrar],
  );

  const sair = useCallback(async () => {
    await api.logout();
    await limparSessao();
    setProfile(null);
  }, []);

  return <Ctx.Provider value={{ profile, carregando, entrar, criar, sair }}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return v;
}
