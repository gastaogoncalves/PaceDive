import { NextResponse } from 'next/server';
import { and, asc, desc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { tasks, timings, workoutExercises, workoutLogs } from '@/db/schema';
import { numericId, route } from '@/lib/http';
import { currentProfileId } from '@/lib/profile';
import { hojeNoBrasil, semanasSeguidas, treinosNaSemana } from '@/lib/amigos';
import { compartilhoDe, exigirAmizade, nomesDe } from '@/lib/amigosDb';

type Ctx = { params: Promise<{ perfilId: string }> };

// GET /api/amigos/perfil/:perfilId — o que o amigo escolheu mostrar.
// Cada bloco só vem se ele ligou aquilo; o resto nem é consultado.
export const GET = route<Ctx>(async (req, { params }) => {
  const eu = await currentProfileId(req);
  const outro = numericId((await params).perfilId);
  const db = getDb();
  await exigirAmizade(db, eu, outro);

  const [compartilho, nomes] = await Promise.all([compartilhoDe(db, outro), nomesDe(db, [outro])]);
  const resposta: Record<string, unknown> = { perfilId: outro, nome: nomes.get(outro) ?? '—', compartilho };

  const precisaDeTreinos = compartilho.treinos || compartilho.conquistas;
  const logs = precisaDeTreinos
    ? await db
        .select({ day: workoutLogs.day, date: workoutLogs.date })
        .from(workoutLogs)
        .where(eq(workoutLogs.profileId, outro))
        .orderBy(desc(workoutLogs.date))
    : [];
  const datas = logs.map((l) => l.date);
  const hoje = hojeNoBrasil();
  // Dias diferentes com treino, como no seu Perfil.
  const total = new Set(datas).size;

  if (compartilho.treinos) {
    resposta.treinos = {
      semana: treinosNaSemana(datas, hoje),
      sequencia: semanasSeguidas(datas, hoje),
      total,
      recentes: logs.slice(0, 10),
    };
  }

  if (compartilho.conquistas) {
    const [feitas, medicoes] = await Promise.all([
      db.select({ id: tasks.id }).from(tasks).where(and(eq(tasks.profileId, outro), eq(tasks.done, true))),
      db.select({ id: timings.id }).from(timings).where(eq(timings.profileId, outro)).catch(() => []),
    ]);
    // Só os totais: as medalhas o app calcula, com a mesma regra do seu Perfil.
    resposta.totais = {
      treinos: total,
      semanasSeguidas: semanasSeguidas(datas, hoje),
      tarefasFeitas: feitas.length,
      medicoes: medicoes.length,
    };
  }

  if (compartilho.treinoCopiavel) {
    // Só o necessário pra copiar: sem a carga (é do corpo dele, não do treino).
    resposta.exercicios = await db
      .select({
        day: workoutExercises.day,
        name: workoutExercises.name,
        exerciseId: workoutExercises.exerciseId,
        gif: workoutExercises.gif,
        sets: workoutExercises.sets,
        reps: workoutExercises.reps,
      })
      .from(workoutExercises)
      .where(eq(workoutExercises.profileId, outro))
      .orderBy(asc(workoutExercises.day), asc(workoutExercises.position));
  }

  return NextResponse.json(resposta);
});
