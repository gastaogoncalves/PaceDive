package com.gat.pacedive.relogio.telas

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.produceState
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.ScalingLazyListScope
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.PositionIndicator
import androidx.wear.compose.material.Scaffold
import androidx.wear.compose.material.Text
import androidx.wear.compose.material.TimeText
import androidx.wear.compose.material.Vignette
import androidx.wear.compose.material.VignettePosition
import com.gat.pacedive.relogio.Cores
import com.gat.pacedive.relogio.ErroDaApi

/** O estado de uma busca: carregando, pronto ou erro (com o recado). */
sealed interface Carga<out T> {
    data object Carregando : Carga<Nothing>
    data class Pronto<T>(val valor: T) : Carga<T>
    data class Erro(val mensagem: String, val desconectado: Boolean) : Carga<Nothing>
}

/** Busca uma vez (e de novo quando `chave` muda). Sem internet vira recado, não crash. */
@Composable
fun <T> carregar(chave: Any?, buscar: suspend () -> T): State<Carga<T>> =
    produceState<Carga<T>>(Carga.Carregando, chave) {
        value = try {
            Carga.Pronto(buscar())
        } catch (e: ErroDaApi) {
            Carga.Erro(e.message ?: "Erro", e.status == 401)
        } catch (e: Exception) {
            Carga.Erro("Sem conexão. Confira a internet do relógio.", false)
        }
    }

/**
 * A moldura de toda tela de lista: hora no topo (acompanha a curva da tela),
 * barra de rolagem na borda, e a lista que encolhe nas pontas — o que faz
 * o conteúdo caber na tela REDONDA sem cortar texto nos cantos.
 * A moldura giratória/touch do Galaxy rola a lista.
 */
@Composable
fun TelaLista(conteudo: ScalingLazyListScope.() -> Unit) {
    val estado = rememberScalingLazyListState()
    Scaffold(
        timeText = { TimeText() },
        vignette = { Vignette(vignettePosition = VignettePosition.TopAndBottom) },
        positionIndicator = { PositionIndicator(scalingLazyListState = estado) },
    ) {
        ScalingLazyColumn(
            state = estado,
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(6.dp),
            content = conteudo,
        )
    }
}

/** Mensagem centralizada (vazio, erro), com texto de tamanho confortável. */
fun ScalingLazyListScope.recado(texto: String, cor: androidx.compose.ui.graphics.Color = Cores.textoSecundario) {
    item {
        Text(
            texto,
            color = cor,
            textAlign = TextAlign.Center,
            style = MaterialTheme.typography.body1,
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
        )
    }
}

/** Trata erro e carregando; chama `pronto` só com o valor. */
fun <T> ScalingLazyListScope.conforme(
    carga: Carga<T>,
    aoDesconectar: () -> Unit,
    pronto: ScalingLazyListScope.(T) -> Unit,
) {
    when (carga) {
        is Carga.Carregando -> recado("Carregando…")
        is Carga.Erro -> {
            if (carga.desconectado) item { LaunchedEffect(Unit) { aoDesconectar() } }
            recado(carga.mensagem, Cores.vermelho)
        }
        is Carga.Pronto -> pronto(carga.valor)
    }
}
