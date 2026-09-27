package com.gat.pacedive.relogio

import com.gat.pacedive.relogio.logica.Exercicio
import com.gat.pacedive.relogio.logica.Nota
import com.gat.pacedive.relogio.logica.lerCompromissos
import com.gat.pacedive.relogio.logica.lerExercicios
import com.gat.pacedive.relogio.logica.lerHabitos
import com.gat.pacedive.relogio.logica.lerNotas
import com.gat.pacedive.relogio.logica.lerRegistros
import com.gat.pacedive.relogio.logica.lerResumo
import com.gat.pacedive.relogio.logica.lerTarefas
import org.json.JSONObject
import java.time.LocalDate

// O que as telas pedem. Os exercícios e as notas ficam guardados em memória
// depois da primeira busca: abrir um exercício ou uma nota não espera a rede
// de novo — no meio da série, cada segundo conta.
class Dados(private val api: Api) {
    private var exercicios: List<Exercicio>? = null
    private var notas: List<Nota>? = null

    suspend fun exercicios(recarregar: Boolean = false): List<Exercicio> {
        if (recarregar || exercicios == null) exercicios = lerExercicios(api.get("/api/workout"))
        return exercicios!!
    }

    suspend fun registros() = lerRegistros(api.get("/api/workout/logs"))
    suspend fun compromissos() = lerCompromissos(api.get("/api/events"))
    suspend fun tarefas() = lerTarefas(api.get("/api/tasks"))
    suspend fun habitos() = lerHabitos(api.get("/api/habits"))
    suspend fun resumo() = lerResumo(api.get("/api/financeiro/resumo?meses=1"))

    suspend fun notas(): List<Nota> {
        if (notas == null) notas = lerNotas(api.get("/api/notes"))
        return notas!!
    }

    suspend fun marcarTarefa(id: Int, feita: Boolean) {
        api.enviar("PATCH", "/api/tasks/$id", JSONObject().put("done", feita))
    }

    /** O treino do dia: é isto que faz a Rotina e o Perfil contarem o dia. */
    suspend fun registrarTreino(dia: String, data: LocalDate) {
        api.enviar("POST", "/api/workout/logs", JSONObject().put("day", dia).put("date", data.toString()))
    }
}
