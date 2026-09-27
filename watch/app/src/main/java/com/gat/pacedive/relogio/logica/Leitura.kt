package com.gat.pacedive.relogio.logica

// Transforma as respostas da API (JSON) nos tipos do relógio. Usa org.json,
// que já vem no Android — e no teste do computador entra como dependência.
//
// Campo que falta ou vem torto vira um valor neutro em vez de derrubar a
// tela inteira: no pulso, "sem hora" é melhor do que um app que fecha.

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate

private fun JSONObject.textoOuNulo(chave: String): String? =
    if (isNull(chave) || !has(chave)) null else optString(chave).takeIf { it.isNotBlank() }

/** numeric do Postgres chega como TEXTO ("12.50"); número também é aceito. */
private fun JSONObject.numeroOuNulo(chave: String): Double? =
    if (isNull(chave) || !has(chave)) null else optString(chave).replace(',', '.').toDoubleOrNull()

private fun data(texto: String?): LocalDate? =
    texto?.take(10)?.let { runCatching { LocalDate.parse(it) }.getOrNull() }

private inline fun <T> JSONArray.lista(ler: (JSONObject) -> T?): List<T> =
    (0 until length()).mapNotNull { i -> optJSONObject(i)?.let(ler) }

fun lerExercicios(json: String): List<Exercicio> = JSONArray(json).lista {
    Exercicio(
        id = it.optInt("id"),
        dia = it.optString("day"),
        nome = it.optString("name"),
        gif = it.textoOuNulo("gif"),
        series = it.optInt("sets", 3),
        reps = it.optString("reps"),
        carga = it.numeroOuNulo("weight"),
        posicao = it.optInt("position"),
    )
}

fun lerRegistros(json: String): List<RegistroDeTreino> = JSONArray(json).lista {
    val d = data(it.textoOuNulo("date")) ?: return@lista null
    RegistroDeTreino(it.optString("day"), d)
}

fun lerCompromissos(json: String): List<Compromisso> = JSONArray(json).lista {
    val d = data(it.textoOuNulo("date")) ?: return@lista null
    Compromisso(
        id = it.optInt("id"),
        titulo = it.optString("title"),
        tipo = it.optString("type"),
        data = d,
        hora = it.textoOuNulo("time"),
        repete = it.textoOuNulo("repeat") ?: "nenhum",
    )
}

fun lerTarefas(json: String): List<Tarefa> = JSONArray(json).lista {
    Tarefa(it.optInt("id"), it.optString("title"), data(it.textoOuNulo("dueDate")), it.optBoolean("done"))
}

fun lerHabitos(json: String): List<Habito> = JSONArray(json).lista {
    val dias = it.optJSONArray("days") ?: JSONArray()
    Habito(it.optString("name"), (0 until 7).map { i -> dias.optBoolean(i) })
}

fun lerNotas(json: String): List<Nota> = JSONArray(json).lista {
    Nota(it.optInt("id"), it.optString("title"), it.optString("content"))
}

fun lerResumo(json: String): List<ResumoDoMes> = JSONArray(json).lista {
    ResumoDoMes(
        mes = it.optString("mes"),
        entradas = it.numeroOuNulo("entradas") ?: 0.0,
        saidas = it.numeroOuNulo("saidas") ?: 0.0,
        saldo = it.numeroOuNulo("saldo") ?: 0.0,
    )
}
