import {
  pgTable,
  serial,
  text,
  varchar,
  date,
  boolean,
  timestamp,
  integer,
  numeric,
  jsonb,
} from 'drizzle-orm/pg-core';

// Schema espelha o modelo de dados do protótipo (Main.dc.html).
// Categorias/tipos ficam como varchar simples (não enum) de propósito —
// mais fácil de evoluir num projeto pessoal sem migration toda hora.

export const tasks = pgTable('tasks', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category: varchar('category', { length: 32 }).notNull(), // trabalho | faculdade | pessoal | academia
  dueDate: date('due_date'), // YYYY-MM-DD, opcional
  done: boolean('done').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const habits = pgTable('habits', {
  id: varchar('id', { length: 32 }).primaryKey(), // ex: 'academia', 'estudo'
  name: text('name').notNull(),
  days: jsonb('days').$type<boolean[]>().notNull().default([false, false, false, false, false, false, false]),
});

export const events = pgTable('events', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  type: varchar('type', { length: 32 }).notNull(), // reuniao | prova | entrega | pessoal
  date: date('date').notNull(),
  time: varchar('time', { length: 16 }), // ex: "14h", opcional
});

export const notes = pgTable('notes', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category: varchar('category', { length: 32 }).notNull(),
  content: text('content').notNull().default(''),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const expenses = pgTable('expenses', {
  id: serial('id').primaryKey(),
  desc: text('desc').notNull(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  type: varchar('type', { length: 16 }).notNull(), // fixo | variavel
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// Configurações simples de usuário único (orçamento mensal, nome de exibição etc.)
// — uma linha só, id fixo = 1, já que o app é de uso pessoal (sem multiusuário).
export const settings = pgTable('settings', {
  id: integer('id').primaryKey().default(1),
  monthlyBudget: numeric('monthly_budget', { precision: 10, scale: 2 }).notNull().default('2500'),
  displayName: text('display_name').notNull().default('Gastão Victor'),
});

// Exercícios do treino do usuário, agrupados por divisão (push/pull/legs).
// `exerciseId` aponta pro banco de animações (github.com/hasaneyldrm/exercises-dataset);
// `name` é o nome em português que o usuário usa de verdade na academia, que
// nem sempre bate com o nome em inglês do dataset.
export const workoutExercises = pgTable('workout_exercises', {
  id: serial('id').primaryKey(),
  day: varchar('day', { length: 16 }).notNull(), // push | pull | legs
  name: text('name').notNull(),
  exerciseId: varchar('exercise_id', { length: 16 }), // id no dataset, null se for livre
  gif: varchar('gif', { length: 96 }), // nome do arquivo .gif
  sets: integer('sets').notNull().default(3),
  reps: varchar('reps', { length: 16 }).notNull().default('10-12'),
  // carga em kg; numeric pra não ter erro de ponto flutuante (chega como string no JSON)
  weight: numeric('weight', { precision: 6, scale: 2 }),
  position: integer('position').notNull().default(0),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});
