import type { Metadata } from 'next';
import { Pagina } from '../Pagina';

export const metadata: Metadata = { title: 'Excluir conta · PaceDive' };

// O link de "exclusão de conta" que a Play Store exige (Segurança dos dados).
export default function ExcluirConta() {
  return (
    <Pagina titulo="Excluir sua conta" atualizada="1º de outubro de 2026">
      <p>Você pode apagar a sua conta do PaceDive e todos os dados dela a qualquer momento.</p>

      <h2>Pelo app (Android ou site)</h2>
      <ol>
        <li>Entre na sua conta.</li>
        <li>
          Toque na sua foto e vá em <b>Configurações</b>.
        </li>
        <li>
          Toque em <b>Excluir conta</b> e confirme duas vezes.
        </li>
      </ol>
      <p>
        No iPhone, o PaceDive funciona pelo site: abra <a href="/app">o app no navegador</a> e siga os mesmos
        passos.
      </p>

      <h2>O que é apagado</h2>
      <p>
        Na hora e sem volta: o perfil, as sessões, tarefas, compromissos, notas, hábitos, treinos, gastos,
        entradas, investimentos, bens, compras e notas fiscais, listas, desejos, medições e lugares do Contador,
        notificações do banco lidas, relógios conectados, amizades, mensagens, avaliação e foto de perfil.
      </p>
      <p>Nada é guardado depois da exclusão.</p>

      <h2>Não consegue entrar?</h2>
      <p>
        Peça a exclusão pelo e-mail de contato do desenvolvedor informado na página do PaceDive na Google Play,
        dizendo o nome do perfil.
      </p>
    </Pagina>
  );
}
