import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as api from './api';
import { limparCache, precarregar, quandoPerderSessao } from './api';
import {
  avisarNoLogin,
  carregarSessao,
  guardarUltimoPerfil,
  limparSessao,
  salvarSessao,
} from './session';
import { estadoBiometria, pedirDigital, type ResultadoDigital } from '../lib/biometria';
import { entrarComGoogle as autorizarNoGoogle, retornoDoGoogle } from '../lib/google';
import type { Profile } from './types';
import { apagarGuardado } from './guardado';

interface AuthState {
  profile: Profile | null;
  carregando: boolean;
  /** Sessão existe, mas está atrás da digital. */
  trancado: boolean;
  destrancar: () => Promise<ResultadoDigital>;
  entrar: (name: string, password: string) => Promise<void>;
  /** Login pelo Google. `false` se você desistiu na tela do Google. */
  entrarComGoogle: () => Promise<boolean>;
  criar: (name: string, password: string) => Promise<void>;
  sair: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [trancado, setTrancado] = useState(false);

  // Servidor recusou a sessão: cai pra tela de login em vez de insistir.
  //
  // Registrado uma vez, fora do ciclo de render, porque qualquer requisição
  // de qualquer tela pode ser a que descobre que a sessão morreu.
  useEffect(() => {
    quandoPerderSessao(() => {
      limparSessao().catch(() => {});
      limparCache();
      setProfile(null);
      setTrancado(false);
    });
  }, []);

  // Restaura a sessão no boot pra não pedir senha toda vez que abre o app.
  //
  // Com a digital ligada, a sessão volta TRANCADA: os dados só aparecem depois
  // do dedo. É o que separa "não precisar digitar senha" de "qualquer um que
  // pegar o celular destravado ver o seu financeiro".
  useEffect(() => {
    (async () => {
      const s = await carregarSessao();
      if (s) {
        const bio = await estadoBiometria();
        setProfile(s.profile);
        setTrancado(bio.ativa && bio.temHardware && bio.cadastrada);
        // Busca tudo já, em paralelo, enquanto você olha a Home. Sem isso a
        // primeira visita a cada aba paga a espera do banco acordar.
        precarregar();
      } else {
        // Na web o login com Google sai da página e volta com o token no
        // endereço; é aqui, no boot, que ele é concluído. No APK nunca há volta.
        try {
          const idToken = await retornoDoGoogle();
          if (idToken) await concluirGoogle(idToken);
        } catch (e) {
          avisarNoLogin(e instanceof Error ? e.message : 'Não consegui entrar com o Google.');
        }
      }
      setCarregando(false);
    })();
  }, []);

  const destrancar = useCallback(async () => {
    const r = await pedirDigital();
    if (r.ok) setTrancado(false);
    return r;
  }, []);

  const entrar = useCallback(async (name: string, password: string) => {
    const { token, profile: p } = await api.login(name, password);
    limparCache(); // o cache é por caminho, não por perfil
    await salvarSessao(token, p);
    await guardarUltimoPerfil(p.name);
    setProfile(p);
    setTrancado(false);
    precarregar();
  }, []);

  const concluirGoogle = useCallback(async (idToken: string) => {
    const { token, profile: p } = await api.loginComGoogle(idToken);
    limparCache();
    await salvarSessao(token, p);
    await guardarUltimoPerfil(p.name);
    setProfile(p);
    setTrancado(false);
    precarregar();
  }, []);

  const entrarGoogle = useCallback(async () => {
    const idToken = await autorizarNoGoogle();
    if (!idToken) return false; // desistiu na tela do Google
    await concluirGoogle(idToken);
    return true;
  }, [concluirGoogle]);

  // Cria e já entra — evita fazer você digitar a senha duas vezes seguidas.
  const criar = useCallback(
    async (name: string, password: string) => {
      await api.createProfile(name, password);
      await entrar(name, password);
    },
    [entrar],
  );

  const sair = useCallback(async () => {
    apagarGuardado(); // as cópias offline deste perfil saem com ele
    await api.logout();
    await limparSessao();
    limparCache(); // ninguém depois de você lê o que ficou em memória
    setProfile(null);
    setTrancado(false);
  }, []);

  return (
    <Ctx.Provider
      value={{
        profile,
        carregando,
        trancado,
        destrancar,
        entrar,
        entrarComGoogle: entrarGoogle,
        criar,
        sair,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return v;
}
