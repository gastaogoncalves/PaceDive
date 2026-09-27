package com.gat.pacedive.relogio

import androidx.compose.runtime.Composable
import coil3.ImageLoader
import coil3.compose.setSingletonImageLoaderFactory
import coil3.gif.AnimatedImageDecoder
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.wear.compose.navigation.SwipeDismissableNavHost
import androidx.wear.compose.navigation.composable
import androidx.wear.compose.navigation.rememberSwipeDismissableNavController
import com.gat.pacedive.relogio.logica.Secao
import com.gat.pacedive.relogio.telas.TelaDescanso
import com.gat.pacedive.relogio.telas.TelaDivisao
import com.gat.pacedive.relogio.telas.TelaExercicio
import com.gat.pacedive.relogio.telas.TelaFinanceiro
import com.gat.pacedive.relogio.telas.TelaHome
import com.gat.pacedive.relogio.telas.TelaInicio
import com.gat.pacedive.relogio.telas.TelaNota
import com.gat.pacedive.relogio.telas.TelaNotas
import com.gat.pacedive.relogio.telas.TelaParear
import com.gat.pacedive.relogio.telas.TelaRotina
import com.gat.pacedive.relogio.telas.TelaTreino
import com.gat.pacedive.relogio.telas.TreinoEmAndamento

// O relógio tem UM login: o do celular. Sem sessão, a única tela é a de
// parear (digitar o código que o celular mostra). Com sessão, abre o
// carrossel, e cada tela se volta deslizando da esquerda pra direita — o
// gesto padrão do Wear OS (SwipeDismissableNavHost).
@Composable
fun AppRelogio(sessao: Sessao, api: Api) {
    var pareado by remember { mutableStateOf(sessao.token != null) }
    if (!pareado) {
        TelaParear(api = api, aoParear = { pareado = true })
        return
    }

    // As animações dos exercícios são GIFs: o decodificador animado entra aqui.
    setSingletonImageLoaderFactory { contexto ->
        ImageLoader.Builder(contexto).components { add(AnimatedImageDecoder.Factory()) }.build()
    }

    val dados = remember { Dados(api) }
    // O treino em andamento sobrevive a ir e voltar entre as telas.
    val treino = remember { TreinoEmAndamento() }
    val nav = rememberSwipeDismissableNavController()
    // Sessão caiu (desconectado pelo celular, senha trocada): volta a parear.
    val aoDesconectar = {
        sessao.sair()
        pareado = false
    }

    SwipeDismissableNavHost(navController = nav, startDestination = "inicio") {
        composable("inicio") {
            TelaInicio(abrir = { secao -> nav.navigate(secao.name.lowercase()) })
        }
        composable(Secao.HOME.name.lowercase()) {
            TelaHome(dados, aoDesconectar, abrirTreino = { nav.navigate("treino") })
        }
        composable(Secao.TREINO.name.lowercase()) {
            TelaTreino(dados, treino, aoDesconectar, abrirDivisao = { nav.navigate("divisao/$it") })
        }
        composable("divisao/{dia}") { entrada ->
            val dia = entrada.arguments?.getString("dia") ?: return@composable
            TelaDivisao(
                dia = dia,
                dados = dados,
                treino = treino,
                aoDesconectar = aoDesconectar,
                abrirExercicio = { nav.navigate("exercicio/$it") },
                aoFinalizar = { nav.popBackStack("inicio", inclusive = false) },
            )
        }
        composable("exercicio/{id}") { entrada ->
            val id = entrada.arguments?.getString("id")?.toIntOrNull() ?: return@composable
            TelaExercicio(id, dados, treino, descansar = { nav.navigate("descanso") })
        }
        composable("descanso") {
            TelaDescanso(voltar = { nav.popBackStack() })
        }
        composable(Secao.ROTINA.name.lowercase()) {
            TelaRotina(dados, aoDesconectar)
        }
        composable(Secao.FINANCEIRO.name.lowercase()) {
            TelaFinanceiro(dados, sessao, aoDesconectar)
        }
        composable(Secao.NOTAS.name.lowercase()) {
            TelaNotas(dados, aoDesconectar, abrir = { nav.navigate("nota/$it") })
        }
        composable("nota/{id}") { entrada ->
            val id = entrada.arguments?.getString("id")?.toIntOrNull() ?: return@composable
            TelaNota(id, dados)
        }
    }
}
