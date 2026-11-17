import 'dotenv/config';
import { PrismaClient, TestStatus, TestType } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { CODING_PROBLEMS } from './seed-data/coding-problems';
import { HTML_CSS_QUESTIONS, IQ_QUESTIONS } from './seed-data/mcq-questions';
import { SEED_USERS } from './seed-data/users';

const prisma = new PrismaClient();

const TESTS = [
  {
    order: 1,
    title: 'IQ Test',
    type: TestType.MCQ,
    durationMinutes: 20,
    status: TestStatus.PUBLISHED,
    questions: IQ_QUESTIONS,
  },
  {
    order: 2,
    title: 'HTML & CSS Test',
    type: TestType.MCQ,
    durationMinutes: 20,
    status: TestStatus.PUBLISHED,
    questions: HTML_CSS_QUESTIONS,
  },
  {
    order: 3,
    title: 'JavaScript Problem Solving',
    type: TestType.CODING,
    durationMinutes: 45,
    status: TestStatus.DRAFT,
    questions: [],
  },
];

async function main() {
  // 1. Seed users (Instructor + Students) with hashed passwords
  for (const u of SEED_USERS) {
    const passwordHash = await bcrypt.hash(u.password, 10);
    await prisma.user.upsert({
      where: { email: u.email },
      update: {
        fullName: u.fullName,
        role: u.role,
        passwordHash,
      },
      create: {
        fullName: u.fullName,
        email: u.email,
        role: u.role,
        passwordHash,
      },
    });
  }

  // 2. Seed tests and content (upsert by order, questions only when test has none)
  for (const t of TESTS) {
    const test = await prisma.test.upsert({
      where: { order: t.order },
      update: {
        title: t.title,
        type: t.type,
        durationMinutes: t.durationMinutes,
        status: t.status,
      },
      create: {
        order: t.order,
        title: t.title,
        type: t.type,
        durationMinutes: t.durationMinutes,
        status: t.status,
      },
    });

    if (t.type === TestType.MCQ && (await prisma.question.count({ where: { testId: test.id } })) === 0) {
      for (const [i, q] of t.questions.entries()) {
        await prisma.question.create({
          data: {
            testId: test.id,
            text: q.text,
            position: i,
            options: {
              create: q.options.map((text, j) => ({
                text,
                isCorrect: j === q.correct,
                position: j,
              })),
            },
          },
        });
      }
    }

    if (t.type === TestType.CODING && (await prisma.problem.count({ where: { testId: test.id } })) === 0) {
      for (const [i, p] of CODING_PROBLEMS.entries()) {
        await prisma.problem.create({
          data: {
            testId: test.id,
            title: p.title,
            description: p.description,
            functionName: p.functionName,
            points: p.points,
            position: i,
            testCases: {
              create: p.testCases.map((c, j) => ({
                visibility: c.visibility,
                args: c.args as never,
                expected: c.expected as never,
                position: j,
              })),
            },
          },
        });
      }
    }
  }

  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
