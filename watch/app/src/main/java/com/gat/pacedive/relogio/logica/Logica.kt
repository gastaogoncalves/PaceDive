package com.gat.pacedive.relogio.logica

// A lógica do relógio, sem nada de Android: dá pra compilar e testar num
// computador comum (projeto `watch/verificar`). As telas só desenham o que
// sai daqui.
//
// Várias regras são CÓPIAS das do app do celular — de propósito iguais, pra
// o relógio e o celular nunca discordarem:
//   - sugestão de treino  → mobile/src/lib/treino.ts
//   - repetição de evento → mobile/src/lib/recorrencia.ts
//   - máscara de valores  → mobile/src/lib/privacidade.ts
// Mudou lá, muda aqui.

import java.time.DayOfWeek
import java.time.LocalDate
import java.time.YearMonth
import java.text.NumberFormat
import java.util.Locale
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

data class Exercicio(
    val id: Int,
    val dia: String,
    val nome: String,
    val gif: String?,
    val series: Int,
    val reps: String,
    val carga: Double?,
    val posicao: Int,
)

data class RegistroDeTreino(val dia: String, val data: LocalDate)

data class Compromisso(
    val id: Int,
    val titulo: String,
    val tipo: String,
    val data: LocalDate,
    val hora: String?,
    val repete: String,
)

data class Tarefa(val id: Int, val titulo: String, val prazo: LocalDate?, val feita: Boolean)

data class Habito(val nome: String, val dias: List<Boolean>)

data class Nota(val id: Int, val titulo: String, val conteudo: String)

data class ResumoDoMes(val mes: String, val entradas: Double, val saidas: Double, val saldo: Double)

// ---------------------------------------------------------------- treino

/** As divisões do ciclo. "livre" fica fora: não faz a rotação andar. */
val CICLO = listOf("push", "pull", "legs")

private val ROTULOS = mapOf(
    "push" to "Peito",
    "pull" to "Costas",
    "legs" to "Perna",
    "livre" to "Livre",
)

/** "push" → "Peito"; divisão criada pelo dono ("peito e tríceps") → "Peito e tríceps". */
fun rotuloDaDivisao(dia: String): String =
    ROTULOS[dia] ?: dia.replaceFirstChar { it.titlecase(Locale.forLanguageTag("pt-BR")) }

/** A divisão seguinte à última feita, em ciclo push → pull → legs. */
fun sugestaoDeTreino(registros: List<RegistroDeTreino>): String {
    val ultimo = registros.sortedByDescending { it.data }.firstOrNull { it.dia in CICLO } ?: return "push"
    return CICLO[(CICLO.indexOf(ultimo.dia) + 1) % CICLO.size]
}

fun treinouHoje(registros: List<RegistroDeTreino>, hoje: LocalDate): String? =
    registros.firstOrNull { it.data == hoje }?.dia

/** As divisões que têm exercício: as do ciclo primeiro, depois as criadas. */
fun divisoes(exercicios: List<Exercicio>): List<String> {
    val existentes = exercicios.map { it.dia }.toSet()
    val doCiclo = CICLO.filter { it in existentes }
    val criadas = existentes.filter { it !in CICLO && it != "livre" }.sorted()
    return doCiclo + criadas
}

fun exerciciosDa(divisao: String, exercicios: List<Exercicio>): List<Exercicio> =
    exercicios.filter { it.dia == divisao }.sortedBy { it.posicao }

// ---------------------------------------------------------------- hoje

/** O compromisso acontece nesse dia? Mesmas regras de mobile/src/lib/recorrencia.ts. */
fun ocorreEm(c: Compromisso, dia: LocalDate): Boolean {
    if (dia.isBefore(c.data)) return false
    return when (c.repete) {
        "diaria" -> true
        "semanal" -> (dia.toEpochDay() - c.data.toEpochDay()) % 7 == 0L
        "quinzenal" -> (dia.toEpochDay() - c.data.toEpochDay()) % 14 == 0L
        "mensal" -> {
            val ultimo = YearMonth.from(dia).lengthOfMonth()
            dia.dayOfMonth == min(c.data.dayOfMonth, ultimo)
        }
        "mensal_ultimo" -> dia.dayOfMonth == YearMonth.from(dia).lengthOfMonth()
        "mensal_ultimo_util" -> dia == ultimoDiaUtil(YearMonth.from(dia))
        "anual" -> {
            if (dia.monthValue != c.data.monthValue) return false
            val ultimo = YearMonth.from(dia).lengthOfMonth()
            dia.dayOfMonth == min(c.data.dayOfMonth, ultimo)
        }
        else -> dia == c.data
    }
}

private fun ultimoDiaUtil(mes: YearMonth): LocalDate {
    var d = mes.atEndOfMonth()
    while (d.dayOfWeek == DayOfWeek.SATURDAY || d.dayOfWeek == DayOfWeek.SUNDAY) d = d.minusDays(1)
    return d
}

/** Os compromissos do dia, na ordem da hora (sem hora vai pro fim). */
fun compromissosDoDia(todos: List<Compromisso>, dia: LocalDate): List<Compromisso> =
    todos.filter { ocorreEm(it, dia) }.sortedWith(compareBy({ it.hora == null }, { it.hora ?: "" }))

/** Tarefas que pedem atenção hoje: abertas com prazo até hoje (atrasadas primeiro). */
fun tarefasDeHoje(todas: List<Tarefa>, hoje: LocalDate): List<Tarefa> =
    todas.filter { !it.feita && it.prazo != null && !it.prazo.isAfter(hoje) }.sortedBy { it.prazo }

/** Hábitos marcados pro dia da semana de hoje. `dias` vai de domingo a sábado. */
fun habitosDeHoje(habitos: List<Habito>, hoje: LocalDate): List<Habito> {
    val indice = hoje.dayOfWeek.value % 7 // domingo = 0
    return habitos.filter { it.dias.getOrNull(indice) == true }
}

// ---------------------------------------------------------------- valores

/** Mesma máscara do celular: formato fixo, pra não entregar a ordem de grandeza. */
const val MASCARA = "R$ **,**"

fun dinheiro(valor: Double, oculto: Boolean): String {
    if (oculto) return MASCARA
    val f = NumberFormat.getCurrencyInstance(Locale.forLanguageTag("pt-BR"))
    return f.format(valor).replace(' ', ' ')
}

/** Relógio do descanso: "1:00", "0:07". */
fun relogio(segundos: Int): String {
    val s = max(0, segundos)
    return "${s / 60}:${(s % 60).toString().padStart(2, '0')}"
}

// ---------------------------------------------------------------- carrossel

/** As seções do carrossel, da esquerda pra direita. O Home fica no meio. */
enum class Secao(val rotulo: String) {
    ROTINA("Rotina"),
    TREINO("Treino"),
    HOME("Home"),
    FINANCEIRO("Financeiro"),
    NOTAS("Notas"),
}

val SECAO_INICIAL = Secao.HOME.ordinal

data class Aparencia(val escala: Float, val opacidade: Float)

/**
 * Como um ícone do carrossel aparece, pela distância até o centro (em páginas).
 *
 * No centro: tamanho cheio. O vizinho (distância 1) aparece pequeno e
 * apagado na borda — "bem ao fundo". Dois pra lá já não aparece: você vê o
 * Financeiro na beirada, mas não as Notas, até arrastar.
 */
fun aparencia(distancia: Float): Aparencia {
    val d = abs(distancia)
    val escala = 1f - 0.45f * min(d, 1f)
    val opacidade = if (d <= 1f) 1f - 0.6f * d else max(0f, 0.4f * (1f - (d - 1f) * 3f))
    return Aparencia(escala, opacidade)
}
