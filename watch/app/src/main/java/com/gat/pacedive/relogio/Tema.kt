package com.gat.pacedive.relogio

import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.wear.compose.material.Colors
import androidx.wear.compose.material.MaterialTheme

// Cores do relógio. Fundo PRETO de verdade: a tela é AMOLED, preto é pixel
// apagado — menos bateria e o maior contraste possível ao ar livre.
//
// Mesma regra do app: cor tem que dizer algo. Laranja = ativo, progresso,
// ação principal. Vermelho = perigo/gasto. Verde = feito/entrada. O resto,
// neutro. Contrastes sobre o preto: branco 21:1, laranja da marca 5,9:1,
// cinza secundário 9,7:1 — todos acima do mínimo de 4,5:1 pra texto.
object Cores {
    val laranja = Color(0xFFFC5200) // COR_DA_MARCA, a mesma do celular
    val fundo = Color(0xFF000000)
    val superficie = Color(0xFF1E2024)
    val superficieAlta = Color(0xFF2B2E34)
    val texto = Color(0xFFFFFFFF)
    val textoSecundario = Color(0xFFB9BEC7)
    val verde = Color(0xFF2DC653)
    val vermelho = Color(0xFFFF5A5F) // o #E63946 do celular, clareado pro fundo preto
}

@Composable
fun TemaPaceDive(conteudo: @Composable () -> Unit) {
    MaterialTheme(
        colors = Colors(
            primary = Cores.laranja,
            primaryVariant = Cores.laranja,
            secondary = Cores.superficieAlta,
            background = Cores.fundo,
            surface = Cores.superficie,
            error = Cores.vermelho,
            onPrimary = Color.White,
            onSecondary = Cores.texto,
            onBackground = Cores.texto,
            onSurface = Cores.texto,
            onSurfaceVariant = Cores.textoSecundario,
            onError = Color.Black,
        ),
        content = conteudo,
    )
}
