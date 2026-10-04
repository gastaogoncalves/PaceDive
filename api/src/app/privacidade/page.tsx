import type { Metadata } from 'next';
import { Pagina } from '../Pagina';

export const metadata: Metadata = { title: 'Política de privacidade · PaceDive' };

// O link que vai na Play Store (Conteúdo do app → Política de privacidade).
// Descreve o que o app faz DE VERDADE — mudou o que o app coleta, muda aqui.
export default function Privacidade() {
  return (
    <Pagina titulo="Política de privacidade" atualizada="1º de outubro de 2026">
      <p>
        O PaceDive organiza tarefas, calendário, rotina, treino, finanças e notas. Esta página explica quais
        dados o app usa, por quê, onde ficam e como apagar.
      </p>

      <h2>O que o app guarda</h2>
      <ul>
        <li>
          <b>Conta:</b> nome do perfil e senha (guardada só como hash, nunca em texto). Se você entra com o
          Google: nome, e-mail e o identificador da conta Google.
        </li>
        <li>
          <b>O que você registra:</b> tarefas, compromissos, notas, hábitos, treinos, gastos, entradas,
          investimentos, bens, listas de compras, desejos e notas fiscais lidas pelo QR.
        </li>
        <li>
          <b>Foto de perfil</b>, se você escolher uma.
        </li>
        <li>
          <b>Localização</b> (só no Contador): lugares que você salva e, enquanto uma medição está rodando, o
          caminho feito — inclusive com o app fechado, se você permitir &quot;o tempo todo&quot;. Fora de uma
          medição o app não acompanha onde você está.
        </li>
        <li>
          <b>Notificações do Nubank</b> (opcional, só Android): se você ligar, o app lê apenas as notificações
          do aplicativo do Nubank e envia o título e o texto delas ao servidor, que transforma compras e Pix em
          lançamentos. Notificações de outros apps são ignoradas e não saem do aparelho.
        </li>
        <li>
          <b>Amigos</b> (opcional): pedidos de amizade, mensagens trocadas e o que você escolher mostrar
          (treinos e conquistas). Dados financeiros nunca são compartilhados com amigos.
        </li>
        <li>
          <b>Avaliação do app</b>, se você enviar uma.
        </li>
      </ul>

      <h2>O que fica só no seu aparelho</h2>
      <ul>
        <li>Câmera: usada só para ler o QR da nota fiscal. Nenhuma foto é guardada.</li>
        <li>
          Microfone: o comando de voz usa o reconhecimento de voz do próprio aparelho; o PaceDive recebe só o
          texto.
        </li>
        <li>Digital/rosto: conferidos pelo sistema do aparelho. O app nunca recebe a sua biometria.</li>
        <li>Uma cópia do que você já abriu, para o app funcionar sem internet. Sair da conta apaga essa cópia.</li>
      </ul>

      <h2>Para que os dados são usados</h2>
      <p>
        Só para o app funcionar para você: mostrar, calcular e sincronizar suas informações entre o celular, o
        site e o relógio. Não há propaganda, não há venda de dados e nada é usado para criar perfil de
        anúncio.
      </p>

      <h2>Onde ficam e com quem passam</h2>
      <ul>
        <li>
          <b>Servidor:</b> Vercel (hospedagem da API) e Neon (banco de dados PostgreSQL). A conexão é sempre
          criptografada (HTTPS).
        </li>
        <li>
          <b>Google:</b> confere o login, quando você entra com o Google.
        </li>
        <li>
          <b>Sefaz</b> do seu estado: consultada com o endereço do QR da nota fiscal, para ler os itens.
        </li>
        <li>
          <b>Busca de endereço</b> (Photon e Nominatim, do OpenStreetMap): recebem o texto que você digita ao
          procurar um lugar, pelo nosso servidor.
        </li>
        <li>
          <b>Mapas</b> (OpenStreetMap): as imagens do mapa da região mostrada são buscadas pelo nosso servidor.
        </li>
      </ul>
      <p>Cada perfil só vê os próprios dados. Ninguém além de você acessa suas informações pelo app.</p>

      <h2>Por quanto tempo</h2>
      <p>
        Enquanto a conta existir. Você pode apagar qualquer item a qualquer hora, e apagar a conta inteira
        (veja abaixo).
      </p>

      <h2>Excluir a conta e os dados</h2>
      <p>
        No app: <b>Perfil → Configurações → Excluir conta</b>. Isso apaga do servidor o perfil e tudo que é
        dele, na hora e sem volta. Detalhes em <a href="/excluir-conta">/excluir-conta</a>.
      </p>

      <h2>Crianças</h2>
      <p>O PaceDive não é feito para menores de 13 anos.</p>

      <h2>Contato</h2>
      <p>
        Dúvidas sobre privacidade: pelo e-mail de contato do desenvolvedor informado na página do PaceDive na
        Google Play.
      </p>
    </Pagina>
  );
}
