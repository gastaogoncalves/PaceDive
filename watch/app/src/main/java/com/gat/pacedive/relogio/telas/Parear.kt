package com.gat.pacedive.relogio.telas

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Backspace
import androidx.compose.material.icons.rounded.Check
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.wear.compose.material.Button
import androidx.wear.compose.material.ButtonDefaults
import androidx.wear.compose.material.Icon
import androidx.wear.compose.material.ListHeader
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.Text
import com.gat.pacedive.relogio.Api
import com.gat.pacedive.relogio.Cores
import com.gat.pacedive.relogio.ErroDaApi
import kotlinx.coroutines.launch

private val TECLA = 52.dp

/**
 * O único "login" do relógio: digitar o código que o celular mostra em
 * Perfil → Configurações → Conectar relógio. Teclado próprio, grande, em
 * vez do teclado do sistema — 6 números não precisam de mais do que isso.
 */
@Composable
fun TelaParear(api: Api, aoParear: () -> Unit) {
    var codigo by remember { mutableStateOf("") }
    var erro by remember { mutableStateOf<String?>(null) }
    var enviando by remember { mutableStateOf(false) }
    val escopo = rememberCoroutineScope()

    fun confirmar() {
        if (codigo.length != 6 || enviando) return
        enviando = true
        erro = null
        escopo.launch {
            try {
                api.parear(codigo)
                aoParear()
            } catch (e: ErroDaApi) {
                erro = e.message
                codigo = ""
            } catch (e: Exception) {
                erro = "Sem conexão. Confira a internet do relógio."
            } finally {
                enviando = false
            }
        }
    }

    fun tecla(t: String) {
        erro = null
        if (codigo.length < 6) codigo += t
    }

    TelaLista {
        item { ListHeader { Text("Conectar ao celular", textAlign = TextAlign.Center) } }
        item {
            Text(
                "No celular: Perfil › Configurações › Conectar relógio",
                style = MaterialTheme.typography.caption1,
                color = Cores.textoSecundario,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp),
            )
        }
        item {
            // Os 6 dígitos, com traço no que falta.
            val visivel = (codigo + "______").take(6).chunked(3).joinToString("  ") { it.toList().joinToString(" ") }
            Text(
                if (enviando) "Conectando…" else visivel,
                style = MaterialTheme.typography.display3,
                color = Cores.texto,
                textAlign = TextAlign.Center,
                modifier = Modifier
                    .fillMaxWidth()
                    .semantics {
                        contentDescription = if (codigo.isEmpty()) "Nenhum número digitado" else "Digitado: ${codigo.toList().joinToString(" ")}"
                        liveRegion = LiveRegionMode.Polite
                    },
            )
        }
        erro?.let { recado(it, Cores.vermelho) }

        // Teclado 3×4. As linhas são itens da lista: no relógio redondo elas
        // encolhem nas pontas e a moldura rola até o fim.
        listOf(listOf("1", "2", "3"), listOf("4", "5", "6"), listOf("7", "8", "9")).forEach { linha ->
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    linha.forEach { t ->
                        Button(
                            onClick = { tecla(t) },
                            colors = ButtonDefaults.secondaryButtonColors(),
                            modifier = Modifier.size(TECLA),
                        ) { Text(t, style = MaterialTheme.typography.title2) }
                    }
                }
            }
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = { erro = null; codigo = codigo.dropLast(1) },
                    colors = ButtonDefaults.secondaryButtonColors(),
                    modifier = Modifier.size(TECLA),
                ) { Icon(Icons.AutoMirrored.Rounded.Backspace, contentDescription = "Apagar") }
                Button(
                    onClick = { tecla("0") },
                    colors = ButtonDefaults.secondaryButtonColors(),
                    modifier = Modifier.size(TECLA),
                ) { Text("0", style = MaterialTheme.typography.title2) }
                // Laranja = a ação principal, e só acende com os 6 números.
                Button(
                    onClick = { confirmar() },
                    enabled = codigo.length == 6 && !enviando,
                    modifier = Modifier.size(TECLA),
                ) { Icon(Icons.Rounded.Check, contentDescription = "Conectar") }
            }
        }
    }
}
