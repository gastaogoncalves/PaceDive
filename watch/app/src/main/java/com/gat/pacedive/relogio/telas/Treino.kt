package com.gat.pacedive.relogio.telas

import android.os.VibrationEffect
import android.os.Vibrator
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Flag
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Timer
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material.Button
import androidx.wear.compose.material.ButtonDefaults
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.CircularProgressIndicator
import androidx.wear.compose.material.CompactChip
import androidx.wear.compose.material.Icon
import androidx.wear.compose.material.ListHeader
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.Text
import coil3.compose.AsyncImage
import com.gat.pacedive.relogio.Cores
import com.gat.pacedive.relogio.Dados
import com.gat.pacedive.relogio.logica.Exercicio
import com.gat.pacedive.relogio.logica.divisoes
import com.gat.pacedive.relogio.logica.exerciciosDa
import com.gat.pacedive.relogio.logica.relogio
import com.gat.pacedive.relogio.logica.rotuloDaDivisao
import com.gat.pacedive.relogio.logica.sugestaoDeTreino
import com.gat.pacedive.relogio.logica.treinouHoje
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.time.LocalDate

/** Os mesmos GIFs do celular (mobile/src/data/exercises.ts). © Gym visual. */
private const val GIF_BASE = "https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/videos/"

/** O treino em andamento: qual divisão e quantas séries de cada exercício. */
class TreinoEmAndamento {
    var dia by mutableStateOf<String?>(null)
    val series = mutableStateMapOf<Int, Int>()

    fun iniciar(novo: String) {
        dia = novo
        series.clear()
    }

    fun limpar() {
        dia = null
        series.clear()
    }
}

private fun detalhe(e: Exercicio): String =
    listOfNotNull("${e.series}×${e.reps}", e.carga?.let { "${formatarCarga(it)} kg" }).joinToString(" · ")

private fun formatarCarga(kg: Double): String =
    if (kg % 1.0 == 0.0) kg.toInt().toString() else kg.toString().replace('.', ',')

// ---------------------------------------------------------------- divisões

/** Escolher o treino: a sugestão de hoje primeiro, depois as outras divisões. */
@Composable
fun TelaTreino(dados: Dados, treino: TreinoEmAndamento, aoDesconectar: () -> Unit, abrirDivisao: (String) -> Unit) {
    val hoje = remember { LocalDate.now() }
    val carga by carregar(hoje) {
        val registros = dados.registros()
        Triple(divisoes(dados.exercicios(recarregar = true)), sugestaoDeTreino(registros), treinouHoje(registros, hoje))
    }
    TelaLista {
        item { ListHeader { Text("Treino") } }
        conforme(carga, aoDesconectar) { (lista, sugestao, feitoHoje) ->
            if (feitoHoje != null) recado("Hoje: ${rotuloDaDivisao(feitoHoje)} feito ✓", Cores.verde)
            if (lista.isEmpty()) recado("Nenhum exercício cadastrado. Monte o treino no celular.")
            val ordem = lista.sortedByDescending { it == sugestao }
            ordem.forEach { dia ->
                item {
                    val andamento = treino.dia == dia
                    Chip(
                        onClick = { abrirDivisao(dia) },
                        modifier = Modifier.fillMaxWidth(),
                        colors = if (dia == sugestao && feitoHoje == null || andamento) ChipDefaults.primaryChipColors() else ChipDefaults.secondaryChipColors(),
                        label = { Text(rotuloDaDivisao(dia)) },
                        secondaryLabel = {
                            Text(
                                when {
                                    andamento -> "Em andamento"
                                    dia == sugestao -> "Sugestão de hoje"
                                    else -> ""
                                },
                            )
                        },
                    )
                }
            }
        }
    }
}

// ---------------------------------------------------------------- uma divisão

/** Os exercícios da divisão; iniciar, acompanhar e finalizar o treino. */
@Composable
fun TelaDivisao(
    dia: String,
    dados: Dados,
    treino: TreinoEmAndamento,
    aoDesconectar: () -> Unit,
    abrirExercicio: (Int) -> Unit,
    aoFinalizar: () -> Unit,
) {
    val carga by carregar(dia) { exerciciosDa(dia, dados.exercicios()) }
    val escopo = rememberCoroutineScope()
    val haptico = LocalHapticFeedback.current
    var salvando by remember { mutableStateOf(false) }
    var recadoFinal by remember { mutableStateOf<String?>(null) }
    val emAndamento = treino.dia == dia

    TelaLista {
        item { ListHeader { Text(rotuloDaDivisao(dia)) } }
        conforme(carga, aoDesconectar) { exercicios ->
            if (!emAndamento) {
                item {
                    Chip(
                        onClick = {
                            haptico.performHapticFeedback(HapticFeedbackType.LongPress)
                            treino.iniciar(dia)
                        },
                        modifier = Modifier.fillMaxWidth(),
                        icon = { Icon(Icons.Rounded.PlayArrow, contentDescription = null) },
                        label = { Text("Iniciar treino") },
                    )
                }
            } else {
                val completos = exercicios.count { (treino.series[it.id] ?: 0) >= it.series }
                recado("$completos de ${exercicios.size} exercícios", Cores.textoSecundario)
            }

            exercicios.forEach { e ->
                item {
                    val feitas = treino.series[e.id] ?: 0
                    val completo = emAndamento && feitas >= e.series
                    Chip(
                        onClick = { abrirExercicio(e.id) },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ChipDefaults.secondaryChipColors(),
                        icon = if (completo) {
                            { Icon(Icons.Rounded.CheckCircle, contentDescription = "feito", tint = Cores.verde) }
                        } else null,
                        label = { Text(e.nome, maxLines = 2, overflow = TextOverflow.Ellipsis) },
                        secondaryLabel = {
                            Text(if (emAndamento) "$feitas/${e.series} séries · ${detalhe(e)}" else detalhe(e))
                        },
                    )
                }
            }

            if (emAndamento) {
                item {
                    Chip(
                        onClick = {
                            if (salvando) return@Chip
                            salvando = true
                            escopo.launch {
                                try {
                                    dados.registrarTreino(dia, LocalDate.now())
                                    recadoFinal = "Treino registrado ✓"
                                    haptico.performHapticFeedback(HapticFeedbackType.LongPress)
                                    delay(1200) // dá tempo de ler o ✓ antes de voltar
                                    treino.limpar()
                                    aoFinalizar()
                                } catch (e: Exception) {
                                    // O treino continua em andamento: nada se perde, é só tentar de novo.
                                    recadoFinal = e.message ?: "Não consegui registrar. Tente de novo."
                                } finally {
                                    salvando = false
                                }
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                        icon = { Icon(Icons.Rounded.Flag, contentDescription = null) },
                        label = { Text(if (salvando) "Registrando…" else "Finalizar treino") },
                        secondaryLabel = { Text("Conta o treino de hoje") },
                    )
                }
                recadoFinal?.let { recado(it, if (it.endsWith("✓")) Cores.verde else Cores.vermelho) }
            }
        }
    }
}

// ---------------------------------------------------------------- um exercício

/** A animação do exercício, as séries e o descanso — o que se usa entre uma série e outra. */
@Composable
fun TelaExercicio(id: Int, dados: Dados, treino: TreinoEmAndamento, descansar: () -> Unit) {
    val carga by carregar(id) { dados.exercicios().first { it.id == id } }
    val haptico = LocalHapticFeedback.current

    TelaLista {
        conforme(carga, aoDesconectar = {}) { e ->
            item { ListHeader { Text(e.nome, textAlign = TextAlign.Center, maxLines = 2) } }
            if (e.gif != null) {
                item {
                    // Fundo branco: os GIFs vêm desenhados sobre branco.
                    Box(
                        Modifier
                            .size(120.dp)
                            .clip(RoundedCornerShape(20.dp))
                            .background(Color.White),
                    ) {
                        AsyncImage(
                            model = GIF_BASE + e.gif,
                            contentDescription = "Animação: ${e.nome}",
                            contentScale = ContentScale.Fit,
                            modifier = Modifier.fillMaxSize(),
                        )
                    }
                }
            }
            val feitas = treino.series[e.id] ?: 0
            item {
                Text(
                    "${detalhe(e)}",
                    style = MaterialTheme.typography.body1,
                    color = Cores.textoSecundario,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            if (treino.dia == e.dia) {
                item {
                    Text(
                        if (feitas >= e.series) "Exercício completo ✓" else "Série ${feitas + 1} de ${e.series}",
                        style = MaterialTheme.typography.title2,
                        color = if (feitas >= e.series) Cores.verde else Cores.texto,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth().semantics { liveRegion = LiveRegionMode.Polite },
                    )
                }
                if (feitas < e.series) {
                    item {
                        Chip(
                            onClick = {
                                treino.series[e.id] = feitas + 1
                                haptico.performHapticFeedback(HapticFeedbackType.LongPress)
                            },
                            modifier = Modifier.fillMaxWidth(),
                            icon = { Icon(Icons.Rounded.CheckCircle, contentDescription = null) },
                            label = { Text("Série feita") },
                        )
                    }
                }
            }
            item {
                Chip(
                    onClick = descansar,
                    modifier = Modifier.fillMaxWidth(),
                    colors = ChipDefaults.secondaryChipColors(),
                    icon = { Icon(Icons.Rounded.Timer, contentDescription = null) },
                    label = { Text("Descanso 1:00") },
                )
            }
            if (feitas > 0 && treino.dia == e.dia) {
                item {
                    CompactChip(
                        onClick = { treino.series[e.id] = feitas - 1 },
                        colors = ChipDefaults.secondaryChipColors(),
                        label = { Text("Desfazer série") },
                    )
                }
            }
        }
    }
}

// ---------------------------------------------------------------- descanso

private const val DESCANSO = 60

/**
 * Um minuto de descanso: anel que esvazia, tempo grande no meio e vibração
 * no fim. A tela fica acesa enquanto conta (senão o relógio apaga no meio).
 */
@Composable
fun TelaDescanso(voltar: () -> Unit) {
    var total by remember { mutableIntStateOf(DESCANSO) }
    var restante by remember { mutableIntStateOf(DESCANSO) }
    val contexto = LocalContext.current
    val view = LocalView.current

    DisposableEffect(Unit) {
        view.keepScreenOn = true
        onDispose { view.keepScreenOn = false }
    }
    LaunchedEffect(Unit) {
        while (restante > 0) {
            delay(1000)
            restante--
        }
        contexto.getSystemService(Vibrator::class.java)
            ?.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 350, 150, 350, 150, 350), -1))
    }

    Box(Modifier.fillMaxSize().background(Cores.fundo), contentAlignment = Alignment.Center) {
        CircularProgressIndicator(
            progress = if (total > 0) restante / total.toFloat() else 0f,
            modifier = Modifier.fillMaxSize().padding(4.dp),
            indicatorColor = Cores.laranja,
            trackColor = Cores.superficieAlta,
            strokeWidth = 8.dp,
        )
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                if (restante > 0) relogio(restante) else "Bora!",
                style = MaterialTheme.typography.display1,
                color = if (restante > 0) Cores.texto else Cores.laranja,
                modifier = Modifier.semantics {
                    // O leitor de tela não fala a cada segundo: só o fim.
                    contentDescription = if (restante > 0) "Descanso: restam $restante segundos" else "Descanso acabou"
                    if (restante == 0) liveRegion = LiveRegionMode.Assertive
                },
            )
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                if (restante > 0) {
                    Button(
                        onClick = {
                            restante += 15
                            total += 15
                        },
                        colors = ButtonDefaults.secondaryButtonColors(),
                        modifier = Modifier.size(52.dp),
                    ) { Text("+15") }
                }
                Button(onClick = voltar, modifier = Modifier.size(52.dp)) {
                    Text(if (restante > 0) "Pular" else "OK")
                }
            }
        }
    }
}
