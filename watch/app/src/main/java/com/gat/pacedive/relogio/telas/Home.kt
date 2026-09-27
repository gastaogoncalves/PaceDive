package com.gat.pacedive.relogio.telas

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.FitnessCenter
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.wear.compose.material.Checkbox
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.Icon
import androidx.wear.compose.material.ListHeader
import androidx.wear.compose.material.Text
import androidx.wear.compose.material.ToggleChip
import com.gat.pacedive.relogio.Cores
import com.gat.pacedive.relogio.Dados
import com.gat.pacedive.relogio.logica.compromissosDoDia
import com.gat.pacedive.relogio.logica.rotuloDaDivisao
import com.gat.pacedive.relogio.logica.sugestaoDeTreino
import com.gat.pacedive.relogio.logica.tarefasDeHoje
import com.gat.pacedive.relogio.logica.treinouHoje
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

private val PT = Locale.forLanguageTag("pt-BR")

/** "Quarta, 30 de setembro" */
fun dataPorExtenso(d: LocalDate): String =
    d.format(DateTimeFormatter.ofPattern("EEEE, d 'de' MMMM", PT)).replaceFirstChar { it.uppercase() }
        .replace("-feira", "")

private class Hoje(
    val treino: String,
    val treinoFeito: Boolean,
    val compromissos: List<com.gat.pacedive.relogio.logica.Compromisso>,
    val tarefas: List<com.gat.pacedive.relogio.logica.Tarefa>,
)

/** O dia de hoje num olhar: treino, compromissos e o que vence hoje. */
@Composable
fun TelaHome(dados: Dados, aoDesconectar: () -> Unit, abrirTreino: () -> Unit) {
    val hoje = remember { LocalDate.now() }
    val carga by carregar(hoje) {
        val registros = dados.registros()
        val feito = treinouHoje(registros, hoje)
        Hoje(
            treino = feito ?: sugestaoDeTreino(registros),
            treinoFeito = feito != null,
            compromissos = compromissosDoDia(dados.compromissos(), hoje),
            tarefas = tarefasDeHoje(dados.tarefas(), hoje),
        )
    }
    // Marcadas aqui ficam marcadas na tela na hora; a rede vem depois.
    val marcadas = remember { mutableStateMapOf<Int, Boolean>() }
    val escopo = rememberCoroutineScope()

    TelaLista {
        item { ListHeader { Text(dataPorExtenso(hoje), textAlign = TextAlign.Center) } }
        conforme(carga, aoDesconectar) { h ->
            item {
                Chip(
                    onClick = abrirTreino,
                    modifier = Modifier.fillMaxWidth(),
                    // Laranja só enquanto é algo a fazer; feito vira neutro com o ✓.
                    colors = if (h.treinoFeito) ChipDefaults.secondaryChipColors() else ChipDefaults.primaryChipColors(),
                    icon = {
                        Icon(
                            if (h.treinoFeito) Icons.Rounded.CheckCircle else Icons.Rounded.FitnessCenter,
                            contentDescription = null,
                            tint = if (h.treinoFeito) Cores.verde else Cores.texto,
                        )
                    },
                    label = { Text(rotuloDaDivisao(h.treino)) },
                    secondaryLabel = { Text(if (h.treinoFeito) "Treino de hoje feito" else "Treino sugerido") },
                )
            }

            item { ListHeader { Text("Compromissos") } }
            if (h.compromissos.isEmpty()) recado("Nada marcado hoje")
            h.compromissos.forEach { c ->
                item {
                    Chip(
                        onClick = {},
                        enabled = true,
                        modifier = Modifier.fillMaxWidth(),
                        colors = ChipDefaults.secondaryChipColors(),
                        label = { Text(c.titulo, maxLines = 2, overflow = TextOverflow.Ellipsis) },
                        secondaryLabel = { Text(listOfNotNull(c.hora, c.tipo.takeIf { it.isNotBlank() }).joinToString(" · ")) },
                    )
                }
            }

            item { ListHeader { Text("Tarefas de hoje") } }
            if (h.tarefas.isEmpty()) recado("Nenhuma pendente")
            h.tarefas.forEach { t ->
                item {
                    val feita = marcadas[t.id] ?: t.feita
                    ToggleChip(
                        checked = feita,
                        onCheckedChange = { novo ->
                            marcadas[t.id] = novo
                            escopo.launch {
                                runCatching { dados.marcarTarefa(t.id, novo) }
                                    .onFailure { marcadas[t.id] = !novo } // falhou: desfaz na tela
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text(t.titulo, maxLines = 2, overflow = TextOverflow.Ellipsis) },
                        secondaryLabel = { if (t.prazo != null && t.prazo.isBefore(hoje)) Text("Atrasada", color = Cores.vermelho) },
                        toggleControl = { Checkbox(checked = feita) },
                    )
                }
            }
        }
    }
}
