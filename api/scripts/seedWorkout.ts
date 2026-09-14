// Cadastra o treino do Gastão: 19 exercícios em 3 divisões (push/pull/legs).
// Cada um já vem ligado ao id do banco de animações, então a tela mostra o GIF
// do movimento sem precisar buscar nada na hora.
//
// Rodar: npm run db:seed:workout   (apaga o treino atual e recadastra)

import { requireDatabaseUrl } from '../src/lib/env';
import { drizzle } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';
import { workoutExercises } from '../src/db/schema';

const TREINO = [
  { day: "push", name: "Supino reto (barra)", exerciseId: "0025", gif: "0025-EIeI8Vf.gif", position: 0 },
  { day: "push", name: "Supino inclinado (barra)", exerciseId: "0047", gif: "0047-3TZduzM.gif", position: 1 },
  { day: "push", name: "Elevação lateral", exerciseId: "0334", gif: "0334-DsgkuIt.gif", position: 2 },
  { day: "push", name: "Desenvolvimento articulado", exerciseId: "0603", gif: "0603-67n3r98.gif", position: 3 },
  { day: "push", name: "Tríceps na polia", exerciseId: "0200", gif: "0200-dU605di.gif", position: 4 },
  { day: "push", name: "Tríceps francês", exerciseId: "0061", gif: "0061-iZop9xO.gif", position: 5 },
  { day: "pull", name: "Puxada frente", exerciseId: "0579", gif: "0579-7F1DVzn.gif", position: 0 },
  { day: "pull", name: "Remada baixa na máquina", exerciseId: "1350", gif: "1350-7I6LNUG.gif", position: 1 },
  { day: "pull", name: "Remada unilateral", exerciseId: "0292", gif: "0292-C0MA9bC.gif", position: 2 },
  { day: "pull", name: "Rosca Scott na máquina", exerciseId: "0592", gif: "0592-b6hQYMb.gif", position: 3 },
  { day: "pull", name: "Rosca bíceps", exerciseId: "0031", gif: "0031-25GPyDY.gif", position: 4 },
  { day: "pull", name: "Rosca bíceps unilateral", exerciseId: "0285", gif: "0285-BU15nH4.gif", position: 5 },
  { day: "legs", name: "Agachamento na máquina", exerciseId: "0743", gif: "0743-Qa55kX1.gif", position: 0 },
  { day: "legs", name: "Leg press", exerciseId: "0739", gif: "0739-10Z2DXU.gif", position: 1 },
  { day: "legs", name: "Cadeira extensora", exerciseId: "0585", gif: "0585-my33uHU.gif", position: 2 },
  { day: "legs", name: "Cadeira flexora", exerciseId: "0599", gif: "0599-Zg3XY7P.gif", position: 3 },
  { day: "legs", name: "Mesa flexora", exerciseId: "0586", gif: "0586-17lJ1kr.gif", position: 4 },
  { day: "legs", name: "Cadeira abdutora", exerciseId: "0597", gif: "0597-CHpahtl.gif", position: 5 },
  { day: "legs", name: "Panturrilha na máquina", exerciseId: "0605", gif: "0605-ykUOVze.gif", position: 6 },
];

async function main() {
  const db = drizzle(neon(requireDatabaseUrl()));
  await db.delete(workoutExercises);
  await db.insert(workoutExercises).values(TREINO);
  console.log(`Treino cadastrado: ${TREINO.length} exercicios.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
