import { Injectable, NotFoundException } from '@nestjs/common';
import { AttemptStatus, Prisma, TestType } from '@prisma/client';
import { AttemptStateService } from '../attempt-state/attempt-state.service';
import { IntegrityService } from '../integrity/integrity.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  LABEL_EXPIRED,
  LABEL_TERMINATED_PREFIX,
  MSG_ATTEMPT_NOT_FOUND,
} from '../common/constants';
import { AttemptsQueryDto } from './dto/attempts-query.dto';

/** Owner: Esmaeel (Task 3, Part D). API.md sections 5.11, 5.12, 8. */
@Injectable()
export class ResultsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly attemptStateService: AttemptStateService,
    private readonly integrityService: IntegrityService,
  ) {}

  async listAttempts(q: AttemptsQueryDto) {
    await this.attemptStateService.expireOverdue();

    const where: Prisma.AttemptWhereInput = {};

    if (q.testId) {
      where.testId = q.testId;
    }

    if (q.status) {
      where.status = q.status as AttemptStatus;
    }

    if (q.search && q.search.trim()) {
      where.user = {
        fullName: {
          contains: q.search.trim(),
          mode: 'insensitive',
        },
      };
    }

    const attempts = await this.prisma.attempt.findMany({
      where,
      orderBy: { startedAt: 'desc' },
      include: {
        user: {
          select: { id: true, fullName: true, email: true },
        },
        test: {
          select: { id: true, title: true, type: true, durationMinutes: true },
        },
        violations: {
          where: { counted: true },
          select: { id: true },
        },
      },
    });

    return attempts.map((a) => {
      let timeUsedSeconds: number | null = null;
      if (a.status === AttemptStatus.SUBMITTED && a.submittedAt) {
        timeUsedSeconds = Math.round((a.submittedAt.getTime() - a.startedAt.getTime()) / 1000);
      } else if (a.status === AttemptStatus.TERMINATED && a.terminatedAt) {
        timeUsedSeconds = Math.round((a.terminatedAt.getTime() - a.startedAt.getTime()) / 1000);
      } else if (a.status === AttemptStatus.EXPIRED) {
        timeUsedSeconds = a.test.durationMinutes * 60;
      }

      const score = a.status === AttemptStatus.EXPIRED ? null : a.score;
      const violationCount = a.violations.length;

      return {
        id: a.id,
        student: { id: a.user.id, fullName: a.user.fullName, email: a.user.email },
        test: { id: a.test.id, title: a.test.title, type: a.test.type },
        status: a.status,
        startedAt: a.startedAt.toISOString(),
        deadline: a.deadline.toISOString(),
        submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
        terminatedAt: a.terminatedAt ? a.terminatedAt.toISOString() : null,
        timeUsedSeconds,
        score,
        violationCount,
        terminationReason: a.terminationReason,
      };
    });
  }

  async getAttemptDetail(attemptId: number) {
    await this.attemptStateService.expireOverdue();

    const a = await this.prisma.attempt.findUnique({
      where: { id: attemptId },
      include: {
        user: {
          select: { id: true, fullName: true, email: true },
        },
        test: {
          select: {
            id: true,
            title: true,
            type: true,
            durationMinutes: true,
            questions: { select: { id: true } },
            problems: {
              select: {
                id: true,
                title: true,
                points: true,
                testCases: { select: { id: true } },
              },
              orderBy: { position: 'asc' },
            },
          },
        },
        mcqAnswers: {
          select: { questionId: true, isCorrect: true },
        },
        problemResults: true,
      },
    });

    if (!a) {
      throw new NotFoundException(MSG_ATTEMPT_NOT_FOUND);
    }

    const violations = await this.integrityService.listViolations(attemptId);
    const violationCount = violations.filter((v) => v.counted).length;

    let timeUsedSeconds: number | null = null;
    if (a.status === AttemptStatus.SUBMITTED && a.submittedAt) {
      timeUsedSeconds = Math.round((a.submittedAt.getTime() - a.startedAt.getTime()) / 1000);
    } else if (a.status === AttemptStatus.TERMINATED && a.terminatedAt) {
      timeUsedSeconds = Math.round((a.terminatedAt.getTime() - a.startedAt.getTime()) / 1000);
    } else if (a.status === AttemptStatus.EXPIRED) {
      timeUsedSeconds = a.test.durationMinutes * 60;
    }

    const score = a.status === AttemptStatus.EXPIRED ? null : a.score;

    const base = {
      id: a.id,
      student: { id: a.user.id, fullName: a.user.fullName, email: a.user.email },
      test: { id: a.test.id, title: a.test.title, type: a.test.type },
      status: a.status,
      startedAt: a.startedAt.toISOString(),
      deadline: a.deadline.toISOString(),
      submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
      terminatedAt: a.terminatedAt ? a.terminatedAt.toISOString() : null,
      timeUsedSeconds,
      score,
      violationCount,
      terminationReason: a.terminationReason,
    };

    if (a.test.type === TestType.MCQ) {
      const correctCount = a.mcqAnswers.filter((ans) => ans.isCorrect).length;
      const totalCount = a.test.questions.length;
      return {
        ...base,
        mcq: { correctCount, totalCount },
        violations,
      };
    } else {
      const problems = a.test.problems.map((p) => {
        const res = a.problemResults.find((pr) => pr.problemId === p.id);
        return {
          problemId: p.id,
          title: p.title,
          runCount: res?.runCount ?? 0,
          submitted: !!res?.submittedAt,
          passedCount: res?.passedCount ?? null,
          totalCount: res?.totalCount ?? null,
          points: res?.points ?? 0,
        };
      });

      return {
        ...base,
        problems,
        violations,
      };
    }
  }

  async listStudentResults(userId: number) {
    await this.attemptStateService.expireOverdue();

    const attempts = await this.prisma.attempt.findMany({
      where: {
        userId,
        status: {
          in: [AttemptStatus.SUBMITTED, AttemptStatus.EXPIRED, AttemptStatus.TERMINATED],
        },
      },
      orderBy: { startedAt: 'desc' },
      include: {
        test: {
          select: { id: true, title: true, type: true },
        },
      },
    });

    return attempts.map((a) => {
      const base = {
        testId: a.test.id,
        testTitle: a.test.title,
        type: a.test.type,
        status: a.status,
        startedAt: a.startedAt.toISOString(),
      };

      if (a.status === AttemptStatus.EXPIRED) {
        return {
          ...base,
          score: null,
          label: LABEL_EXPIRED,
          submittedAt: null,
        };
      }

      if (a.status === AttemptStatus.TERMINATED) {
        const score = a.score ?? 0;
        return {
          ...base,
          score,
          label: `${LABEL_TERMINATED_PREFIX} (${score}%)`,
          submittedAt: null,
          terminatedAt: a.terminatedAt ? a.terminatedAt.toISOString() : null,
          terminationReason: a.terminationReason,
        };
      }

      // SUBMITTED
      const score = a.score ?? 0;
      return {
        ...base,
        score,
        label: `${score}%`,
        submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
      };
    });
  }
}

