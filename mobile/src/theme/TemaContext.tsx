import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useColorScheme } from 'react-native';
import { construirPaleta, type Paleta } from './paletas';
import { COR_DO_APP } from './marca';
import { getSettings, updateSettings } from '../data/api';
import { useAuth } from '../data/AuthContext';
import type { Settings, Tema } from '../data/types';
import { chave, gravar, ler } from '../data/cofre';
import { definirValoresOcultos } from '../lib/privacidade';

/** A onda de cor que atravessa a tela na troca de tema. */
export interface Revelacao {
  /** Onde o dedo tocou, em coordenadas de tela. */
  x: number;
  y: number;
  /** A cor de fundo do tema que está CHEGANDO. */
  cor: string;
  tema: Tema;
  /** O botão de sol/lua, pra desenhar a cópia dele por cima da revelação. */
  botao?: { x: number; y: number; largura: number; altura: number };
}

interface Estado {
  paleta: Paleta;
  settings: Settings;
  /** Aplica na hora e persiste depois — a interface não espera a rede. */
  atualizar: (patch: Partial<Settings>) => void;
  recarregar: () => void;
  /** Troca de tema com animação. `origem` é o ponto tocado. */
  trocarTema: (tema: Tema, origem?: { x: number; y: number; botao?: Revelacao['botao'] }) => void;
  revelacao: Revelacao | null;
  /** Chamado pela animação quando a tela está coberta: é a hora de trocar. */
  cobrir: () => void;
  /** Chamado quando a onda termina de sumir. */
  terminar: () => void;
  /** "Ocultar valores": todo dinheiro vira R$ •••• (lib/privacidade.ts). */
  valoresOcultos: boolean;
  alternarValores: () => void;
}

const VAZIO: Settings = {
  monthlyBudget: 0,
  displayName: '',
  avatarUri: null,
  accentColor: null,
  // Claro é o padrão do app, e vale já na tela de login.
  //
  // Este objeto é o que vigora ANTES de as settings chegarem do servidor —
  // então ele é, na prática, o tema da tela de entrada. Com 'escuro' aqui, o
  // app abria escuro, logava, e só então clareava: uma piscada de tema a cada
  // abertura.
  theme: 'claro',
};

const Ctx = createContext<Estado | null>(null);

// Uma fonte só de verdade pra aparência.
//
// Resolve dois problemas de uma vez:
//   1. a foto de perfil aparecia em umas telas e não em outras, porque cada
//      cabeçalho buscava as settings por conta própria e em momentos diferentes;
//   2. o tema claro, que precisa de uma paleta trocável pelo app inteiro.
const CHAVE_OCULTOS = chave('valoresOcultos');

export function TemaProvider({ children }: { children: React.ReactNode }) {
  const doSistema = useColorScheme();
  const [settings, setSettings] = useState<Settings>(VAZIO);

  // Ocultar valores fica NO APARELHO, como nos bancos: esconder no celular
  // não esconde no site, e vice-versa. A chave de módulo é acertada aqui,
  // durante o render, pra valer já neste desenho — e como o valor do
  // contexto muda, toda tela que usa o tema redesenha junto.
  const [valoresOcultos, setValoresOcultos] = useState(false);
  useEffect(() => {
    ler(CHAVE_OCULTOS).then((v) => setValoresOcultos(v === '1'));
  }, []);
  definirValoresOcultos(valoresOcultos);
  const alternarValores = useCallback(() => {
    setValoresOcultos((v) => {
      gravar(CHAVE_OCULTOS, v ? '0' : '1');
      return !v;
    });
  }, []);

  const recarregar = useCallback(() => {
    getSettings()
      .then(setSettings)
      .catch(() => {});
  }, []);

  // Só busca quando JÁ EXISTE sessão.
  //
  // Antes buscava no primeiro render, antes de a sessão voltar do cofre, e
  // essa requisição sem token levava um 401 do servidor — 401 legítimo, que o
  // tratamento de erro confundia com "sessão expirada" e usava pra apagar a
  // sessão recém-restaurada. Esperar o perfil remove a corrida na origem, e de
  // quebra o tema carrega sozinho logo depois do login.
  const { profile } = useAuth();
  useEffect(() => {
    if (profile) recarregar();
  }, [profile, recarregar]);

  // A troca de tema é adiada até a tela estar coberta pela onda.
  //
  // Trocar na hora do toque e animar depois mostraria a tela nova antes da
  // animação — a transição viraria enfeite atrasado em vez de transição.
  const [revelacao, setRevelacao] = useState<Revelacao | null>(null);

  const trocarTema = useCallback(
    (tema: Tema, origem?: { x: number; y: number; botao?: Revelacao['botao'] }) => {
      setRevelacao((emCurso) => {
        if (emCurso) return emCurso; // uma onda por vez
        const chegando = construirPaleta(COR_DO_APP, tema === 'claro' ? 'light' : 'dark');
        return {
          // Sem ponto de origem (teclado, leitor de tela), a onda nasce do
          // meio da tela: continua legível como transição.
          x: origem?.x ?? 0,
          y: origem?.y ?? 0,
          cor: chegando.surface,
          tema,
          botao: origem?.botao,
        };
      });
    },
    [],
  );

  const cobrir = useCallback(() => {
    setRevelacao((r) => {
      if (r) atualizarRef.current({ theme: r.tema });
      return r;
    });
  }, []);

  const terminar = useCallback(() => setRevelacao(null), []);

  const atualizar = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => ({ ...s, ...patch }));
    updateSettings(patch).catch(() => {});
  }, []);

  const paleta = useMemo(() => {
    const escolha: Tema = settings.theme ?? 'claro';
    const esquema: 'dark' | 'light' =
      escolha === 'auto' ? (doSistema === 'light' ? 'light' : 'dark')
      : escolha === 'claro' ? 'light'
      : 'dark';

    // A semente vem do CÓDIGO, não das settings.
    //
    // Chegou a sair da cor escolhida no Perfil, e isso foi desfeito a pedido:
    // a cor do app é decisão de projeto, não preferência de quem usa. O ganho
    // de virar variável fica de pé — trocar `COR_DO_APP` retinge tudo, com o
    // contraste refeito sozinho.
    return construirPaleta(COR_DO_APP, esquema);
  }, [settings.theme, doSistema]);

  // `cobrir` é chamado de dentro de uma animação, e precisa da versão mais
  // recente de `atualizar` sem se redeclarar a cada render — senão o efeito
  // que dispara a animação reiniciaria no meio dela.
  const atualizarRef = useRef(atualizar);
  useEffect(() => {
    atualizarRef.current = atualizar;
  }, [atualizar]);

  return (
    <Ctx.Provider
      value={{
        paleta,
        settings,
        atualizar,
        recarregar,
        trocarTema,
        revelacao,
        cobrir,
        terminar,
        valoresOcultos,
        alternarValores,
      }}
    >
      {children}
    </Ctx.Provider>
  );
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
