package com.gat.pacedive.relogio.telas

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.wrapContentSize
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.EventRepeat
import androidx.compose.material.icons.rounded.FitnessCenter
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Description
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material.HorizontalPageIndicator
import androidx.wear.compose.material.Icon
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.PageIndicatorState
import androidx.wear.compose.material.Scaffold
import androidx.wear.compose.material.Text
import androidx.wear.compose.material.TimeText
import com.gat.pacedive.relogio.Cores
import com.gat.pacedive.relogio.logica.SECAO_INICIAL
import com.gat.pacedive.relogio.logica.Secao
import com.gat.pacedive.relogio.logica.aparencia
import kotlinx.coroutines.launch
import kotlin.math.abs
import kotlin.math.sign

private fun icone(s: Secao): ImageVector = when (s) {
    Secao.ROTINA -> Icons.Rounded.EventRepeat
    Secao.TREINO -> Icons.Rounded.FitnessCenter
    Secao.HOME -> Icons.Rounded.Home
    Secao.FINANCEIRO -> Icons.Rounded.AccountBalanceWallet
    Secao.NOTAS -> Icons.Rounded.Description
}

/**
 * A tela inicial: um carrossel de ícones grandes, com o Home no meio.
 *
 * Ordem: Rotina · Treino · [Home] · Financeiro · Notas. O vizinho aparece
 * pequeno e apagado na beirada ("bem ao fundo"); o de dois pra lá não
 * aparece — só surge quando você arrasta, do mesmo jeito (a conta está em
 * `aparencia()`, testada em watch/verificar).
 *
 * Acessibilidade: cada ícone tem nome falado (TalkBack), alvo de toque de
 * 96dp (o mínimo é 48), vibração leve a cada troca, e a moldura do relógio
 * também passa as páginas — dá pra usar sem arrastar.
 */
@Composable
fun TelaInicio(abrir: (Secao) -> Unit) {
    val secoes = Secao.entries
    val estado = rememberPagerState(initialPage = SECAO_INICIAL) { secoes.size }
    val escopo = rememberCoroutineScope()
    val foco = remember { FocusRequester() }
    val haptico = LocalHapticFeedback.current
    var giro by remember { mutableFloatStateOf(0f) }

    // Um "tique" a cada página nova, como a moldura dos apps da Samsung.
    val primeira = remember { booleanArrayOf(true) }
    LaunchedEffect(estado.currentPage) {
        if (primeira[0]) primeira[0] = false else haptico.performHapticFeedback(HapticFeedbackType.TextHandleMove)
    }
    LaunchedEffect(Unit) { foco.requestFocus() }

    val indicador = object : PageIndicatorState {
        override val pageOffset: Float get() = estado.currentPageOffsetFraction
        override val selectedPage: Int get() = estado.currentPage
        override val pageCount: Int get() = secoes.size
    }

    Scaffold(timeText = { TimeText() }) {
        Box(Modifier.fillMaxSize()) {
            HorizontalPager(
                state = estado,
                // A página é mais estreita que a tela: é o que deixa o vizinho
                // aparecer na borda.
                contentPadding = PaddingValues(horizontal = 52.dp),
                modifier = Modifier
                    .fillMaxSize()
                    .onRotaryScrollEvent { e ->
                        // Girar a moldura passa a página (um passo por "clique").
                        giro += e.verticalScrollPixels
                        if (abs(giro) > 40f) {
                            val alvo = (estado.currentPage + sign(giro).toInt()).coerceIn(0, secoes.lastIndex)
                            giro = 0f
                            escopo.launch { estado.animateScrollToPage(alvo) }
                        }
                        true
                    }
                    .focusRequester(foco)
                    .focusable(),
            ) { pagina ->
                val secao = secoes[pagina]
                val distancia = (estado.currentPage - pagina) + estado.currentPageOffsetFraction
                val ap = aparencia(distancia)
                val noCentro = pagina == estado.currentPage

                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier
                            .wrapContentSize(unbounded = true)
                            .graphicsLayer {
                                scaleX = ap.escala
                                scaleY = ap.escala
                                alpha = ap.opacidade
                            },
                    ) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .requiredSize(96.dp)
                                .clip(CircleShape)
                                // Laranja = o que está ativo (o do centro). Os outros, neutros.
                                .background(if (noCentro) Cores.laranja else Cores.superficieAlta)
                                .clickable(role = Role.Button, onClickLabel = "Abrir") {
                                    if (noCentro) abrir(secao) else escopo.launch { estado.animateScrollToPage(pagina) }
                                }
                                .semantics {
                                    contentDescription = secao.rotulo
                                    stateDescription = if (noCentro) "selecionado" else ""
                                },
                        ) {
                            Icon(icone(secao), contentDescription = null, tint = Cores.texto, modifier = Modifier.size(48.dp))
                        }
                        Text(
                            secao.rotulo,
                            style = MaterialTheme.typography.title3,
                            color = Cores.texto,
                            modifier = Modifier
                                .padding(top = 10.dp)
                                .graphicsLayer { alpha = if (noCentro) 1f else 0f },
                        )
                    }
                }
            }
            // Os pontinhos na curva de baixo: onde você está entre as cinco.
            HorizontalPageIndicator(
                pageIndicatorState = indicador,
                modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 6.dp),
                selectedColor = Cores.texto,
                unselectedColor = Cores.superficieAlta,
            )
        }
    }
}
