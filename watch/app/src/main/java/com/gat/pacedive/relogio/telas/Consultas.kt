package com.gat.pacedive.relogio.telas

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.Icon
import androidx.wear.compose.material.ListHeader
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.Text
import androidx.wear.compose.material.ToggleChip
import androidx.wear.compose.material.Switch
import com.gat.pacedive.relogio.Cores
import com.gat.pacedive.relogio.Dados
import com.gat.pacedive.relogio.Sessao
import com.gat.pacedive.relogio.logica.dinheiro
import com.gat.pacedive.relogio.logica.habitosDeHoje
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import java.util.Locale

private val LETRAS = listOf("D", "S", "T", "Q", "Q", "S", "S")

// ---------------------------------------------------------------- rotina

/** Os hábitos de hoje e em que dias da semana cada um acontece. Só consulta. */
@Composable
fun TelaRotina(dados: Dados, aoDesconectar: () -> Unit) {
    val hoje = remember { LocalDate.now() }
    val carga by carregar(hoje) { dados.habitos() }
    TelaLista {
        item { ListHeader { Text("Rotina") } }
        conforme(carga, aoDesconectar) { habitos ->
            val deHoje = habitosDeHoje(habitos, hoje)
            item { ListHeader { Text("Hoje") } }
            if (deHoje.isEmpty()) recado("Nenhum hábito hoje")
            deHoje.forEach { h ->
                item {
                    Chip(
                        onClick = {},
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text(h.nome, maxLines = 2, overflow = TextOverflow.Ellipsis) },
                        secondaryLabel = { Text(semana(h.dias)) },
                    )
                }
            }
            val outros = habitos - deHoje.toSet()
            if (outros.isNotEmpty()) item { ListHeader { Text("Outros dias") } }
            outros.forEach { h ->
                item {
                    Chip(
                        onClick = {},
                        modifier = Modifier.fillMaxWidth(),
                        colors = ChipDefaults.secondaryChipColors(),
                        label = { Text(h.nome, maxLines = 2, overflow = TextOverflow.Ellipsis) },
                        secondaryLabel = { Text(semana(h.dias)) },
                    )
                }
            }
        }
    }
}

/** "S T Q Q S" — só as letras dos dias marcados. */
private fun semana(dias: List<Boolean>): String =
    dias.mapIndexedNotNull { i, marcado -> if (marcado) LETRAS[i] else null }.joinToString(" ").ifEmpty { "sem dias" }

// ---------------------------------------------------------------- financeiro

/**
 * O mês num olhar: saldo, quanto entrou e quanto saiu. Só leitura. Os valores
 * começam ESCONDIDOS (a tela do pulso fica à vista de quem está do lado);
 * a escolha fica guardada no relógio.
 */
@Composable
fun TelaFinanceiro(dados: Dados, sessao: Sessao, aoDesconectar: () -> Unit) {
    val carga by carregar(Unit) { dados.resumo() }
    var visiveis by remember { mutableStateOf(sessao.valoresVisiveis) }
    val nomeDoMes = YearMonth.now().format(DateTimeFormatter.ofPattern("MMMM", Locale.forLanguageTag("pt-BR")))
        .replaceFirstChar { it.uppercase() }

    TelaLista {
        item { ListHeader { Text(nomeDoMes) } }
        conforme(carga, aoDesconectar) { meses ->
            val m = meses.lastOrNull()
            if (m == null) {
                recado("Sem lançamentos este mês")
                return@conforme
            }
            item {
                Text(
                    "SALDO DO MÊS",
                    style = MaterialTheme.typography.caption2,
                    color = Cores.textoSecundario,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            item {
                Text(
                    (if (visiveis) (if (m.saldo < 0) "− " else "+ ") else "") + dinheiro(kotlin.math.abs(m.saldo), !visiveis),
                    style = MaterialTheme.typography.title1,
                    // Escondido, nem a cor: verde/vermelho já diria se sobrou.
                    color = when {
                        !visiveis -> Cores.texto
                        m.saldo < 0 -> Cores.vermelho
                        else -> Cores.verde
                    },
                    textAlign = TextAlign.Center,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            item { Linha("Entrou", dinheiro(m.entradas, !visiveis), Cores.verde, visiveis) }
            item { Linha("Saiu", dinheiro(m.saidas, !visiveis), Cores.vermelho, visiveis) }
            item {
                ToggleChip(
                    checked = visiveis,
                    onCheckedChange = {
                        visiveis = it
                        sessao.valoresVisiveis = it
                    },
                    modifier = Modifier.fillMaxWidth(),
                    label = { Text(if (visiveis) "Esconder valores" else "Mostrar valores") },
                    appIcon = { Icon(if (visiveis) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility, contentDescription = null) },
                    toggleControl = { Switch(checked = visiveis) },
                )
            }
        }
    }
}

@Composable
private fun Linha(rotulo: String, valor: String, cor: androidx.compose.ui.graphics.Color, colorir: Boolean) {
    androidx.compose.foundation.layout.Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
        horizontalArrangement = androidx.compose.foundation.layout.Arrangement.SpaceBetween,
    ) {
        Text(rotulo, style = MaterialTheme.typography.body1, color = Cores.textoSecundario)
        Text(valor, style = MaterialTheme.typography.body1, color = if (colorir) cor else Cores.texto)
    }
}

// ---------------------------------------------------------------- notas

/** As notas, pra ler. Criar e editar fica no celular. */
@Composable
fun TelaNotas(dados: Dados, aoDesconectar: () -> Unit, abrir: (Int) -> Unit) {
    val carga by carregar(Unit) { dados.notas() }
    TelaLista {
        item { ListHeader { Text("Notas") } }
        conforme(carga, aoDesconectar) { notas ->
            if (notas.isEmpty()) recado("Nenhuma nota")
            notas.forEach { n ->
                item {
                    Chip(
                        onClick = { abrir(n.id) },
                        modifier = Modifier.fillMaxWidth(),
                        colors = ChipDefaults.secondaryChipColors(),
                        label = { Text(n.titulo.ifBlank { "Sem título" }, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                        secondaryLabel = { Text(n.conteudo.lineSequence().firstOrNull().orEmpty(), maxLines = 1, overflow = TextOverflow.Ellipsis) },
                    )
                }
            }
        }
    }
}

@Composable
fun TelaNota(id: Int, dados: Dados) {
    val carga by carregar(id) { dados.notas().first { it.id == id } }
    TelaLista {
        conforme(carga, aoDesconectar = {}) { n ->
            item { ListHeader { Text(n.titulo.ifBlank { "Sem título" }, textAlign = TextAlign.Center) } }
            // Um parágrafo por item: a lista curva cada um na tela redonda,
            // e a moldura rola o texto.
            n.conteudo.split("\n").filter { it.isNotBlank() }.forEach { paragrafo ->
                item {
                    Text(
                        paragrafo,
                        style = MaterialTheme.typography.body1,
                        color = Cores.texto,
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp),
                    )
                }
            }
            if (n.conteudo.isBlank()) recado("Nota vazia")
        }
    }
}
