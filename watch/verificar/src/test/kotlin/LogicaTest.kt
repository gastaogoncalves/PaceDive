import com.gat.pacedive.relogio.logica.*
import java.time.LocalDate
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class LogicaTest {
    private fun d(texto: String): LocalDate = LocalDate.parse(texto)

    @Test fun `sugestao segue o ciclo e ignora o livre`() {
        val r = listOf(RegistroDeTreino("pull", d("2026-09-20")), RegistroDeTreino("livre", d("2026-09-22")))
        assertEquals("legs", sugestaoDeTreino(r))
        assertEquals("push", sugestaoDeTreino(emptyList()))
        assertEquals("push", sugestaoDeTreino(listOf(RegistroDeTreino("legs", d("2026-09-21")))))
    }

    @Test fun `rotulos das divisoes`() {
        assertEquals("Peito", rotuloDaDivisao("push"))
        assertEquals("Peito e tríceps", rotuloDaDivisao("peito e tríceps"))
    }

    @Test fun `divisoes do ciclo primeiro`() {
        val ex = listOf("funcional", "legs", "push").mapIndexed { i, dia -> Exercicio(i, dia, "x", null, 3, "10", null, i) }
        assertEquals(listOf("push", "legs", "funcional"), divisoes(ex))
    }

    @Test fun `repeticao igual ao celular`() {
        fun c(data: String, rep: String) = Compromisso(1, "t", "x", d(data), null, rep)
        assertTrue(ocorreEm(c("2026-09-01", "semanal"), d("2026-09-15")))
        assertTrue(!ocorreEm(c("2026-09-01", "semanal"), d("2026-09-16")))
        assertTrue(ocorreEm(c("2026-09-01", "quinzenal"), d("2026-09-29")))
        assertTrue(ocorreEm(c("2026-01-31", "mensal"), d("2026-02-28")), "dia 31 encosta no fim de fevereiro")
        assertTrue(ocorreEm(c("2026-01-10", "mensal_ultimo"), d("2026-09-30")))
        assertTrue(ocorreEm(c("2026-01-10", "mensal_ultimo_util"), d("2026-10-30")), "31/10/2026 é sábado")
        assertTrue(ocorreEm(c("2025-03-05", "anual"), d("2026-03-05")))
        assertTrue(!ocorreEm(c("2026-10-01", "semanal"), d("2026-09-24")), "antes de começar não acontece")
        assertTrue(ocorreEm(c("2026-09-30", "nenhum"), d("2026-09-30")))
    }

    @Test fun `compromissos do dia na ordem da hora`() {
        val lista = listOf(
            Compromisso(1, "sem hora", "x", d("2026-09-30"), null, "nenhum"),
            Compromisso(2, "tarde", "x", d("2026-09-30"), "15:00", "nenhum"),
            Compromisso(3, "manhã", "x", d("2026-09-30"), "08:30", "nenhum"),
        )
        assertEquals(listOf("manhã", "tarde", "sem hora"), compromissosDoDia(lista, d("2026-09-30")).map { it.titulo })
    }

    @Test fun `tarefas de hoje`() {
        val t = listOf(
            Tarefa(1, "atrasada", d("2026-09-28"), false),
            Tarefa(2, "hoje", d("2026-09-30"), false),
            Tarefa(3, "amanhã", d("2026-10-01"), false),
            Tarefa(4, "feita", d("2026-09-30"), true),
            Tarefa(5, "sem prazo", null, false),
        )
        assertEquals(listOf("atrasada", "hoje"), tarefasDeHoje(t, d("2026-09-30")).map { it.titulo })
    }

    @Test fun `habitos do dia da semana`() {
        val h = listOf(Habito("Academia", listOf(false, true, true, true, true, true, false)))
        assertEquals(1, habitosDeHoje(h, d("2026-09-30")).size, "quarta")
        assertEquals(0, habitosDeHoje(h, d("2026-09-27")).size, "domingo")
    }

    @Test fun `dinheiro e mascara`() {
        assertEquals("R$ 1.234,50", dinheiro(1234.5, false))
        assertEquals("R$ *.***,**", dinheiro(1234.5, true))
        assertEquals("1:00", relogio(60))
        assertEquals("0:07", relogio(7))
        assertEquals("0:00", relogio(-3))
    }

    @Test fun `carrossel mostra o vizinho e esconde o de dois pra la`() {
        assertEquals(1f, aparencia(0f).escala)
        assertTrue(aparencia(1f).opacidade in 0.3f..0.5f, "vizinho aparece apagado")
        assertEquals(0f, aparencia(2f).opacidade, "dois pra lá some")
        assertEquals(aparencia(-1f), aparencia(1f), "simétrico")
        assertEquals(Secao.HOME, Secao.entries[SECAO_INICIAL])
    }

    @Test fun `leitura do json da api`() {
        val ex = lerExercicios("""[{"id":1,"day":"push","name":"Supino","gif":"0025.gif","sets":4,"reps":"10-12","weight":"42.50","position":0},{"id":2,"day":"push","name":"Crucifixo","gif":null,"sets":3,"reps":"12","weight":null,"position":1}]""")
        assertEquals(42.5, ex[0].carga)
        assertEquals(null, ex[1].gif)
        val c = lerCompromissos("""[{"id":1,"title":"Dentista","type":"saude","date":"2026-09-30","time":null,"repeat":"nenhum"},{"id":2,"title":"quebrado"}]""")
        assertEquals(1, c.size, "sem data é ignorado, não derruba")
        val r = lerResumo("""[{"mes":"2026-09","entradas":3200,"saidas":"2100.5","saldo":1099.5}]""")
        assertEquals(2100.5, r[0].saidas)
    }
}
