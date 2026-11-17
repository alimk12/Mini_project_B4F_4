import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AttemptStatus, Prisma, TestType, ViolationType } from '@prisma/client';
import * as crypto from 'crypto';
import { AttemptStateService } from '../attempt-state/attempt-state.service';
import { ScoringService } from '../attempt-state/scoring.service';
import { ClockService } from '../common/clock.service';
import {
  CLIPBOARD_VIOLATION_LIMIT,
  FOCUS_VIOLATION_LIMIT,
  LABEL_TERMINATED_PREFIX,
  MSG_ATTEMPT_NOT_FOUND,
  REASON_CLIPBOARD_LIMIT,
  REASON_FOCUS_LIMIT,
  VIOLATION_DEDUPE_SECONDS,
  WARNING_CLIPBOARD_1,
  WARNING_CLIPBOARD_2,
  WARNING_FOCUS_1,
} from '../common/constants';
import { PrismaService } from '../prisma/prisma.service';
import { ClientViolationType } from './dto/violation.dto';

export const FOCUS_TYPES: ViolationType[] = ['FULLSCREEN_EXIT', 'TAB_HIDDEN'];
export const CLIPBOARD_TYPES: ViolationType[] = ['COPY', 'CUT', 'PASTE_EXTERNAL', 'DROP_EXTERNAL'];

export type ViolationGroup = 'FOCUS' | 'CLIPBOARD' | 'SESSION';

export const getViolationGroup = (type: ViolationType): ViolationGroup => {
  if (FOCUS_TYPES.includes(type)) return 'FOCUS';
  if (CLIPBOARD_TYPES.includes(type)) return 'CLIPBOARD';
  return 'SESSION';
};

export const terminatedLabel = (score: number | null) => `${LABEL_TERMINATED_PREFIX} (${score ?? 0}%)`;


/** Owner: Esmaeel (Task 3). API.md section 19. The server counts, warns and terminates. */
@Injectable()
export class IntegrityService {
  private readonly logger = new Logger(IntegrityService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: ClockService,
    private readonly attemptStateService: AttemptStateService,
    private readonly scoringService: ScoringService,
  ) {}

  async issueSessionKey(tx: Prisma.TransactionClient, attemptId: number, isResume: boolean): Promise<string> {
    const sessionKey = crypto.randomBytes(32).toString('hex');
    await tx.attempt.update({
      where: { id: attemptId },
      data: { sessionKey },
    });

    if (isResume) {
      await tx.attemptViolation.create({
        data: {
          attemptId,
          type: ViolationType.NEW_SESSION,
          counted: false,
          occurredAt: this.clock.now(),
        },
      });
      this.logger.log('session replaced');
    }

    return sessionKey;
  }

  async getIntegrity(attemptId: number) {
    const violations = await this.prisma.attemptViolation.findMany({
      where: { attemptId, counted: true },
      select: { type: true },
    });

    let focusViolations = 0;
    let clipboardViolations = 0;

    for (const v of violations) {
      if (FOCUS_TYPES.includes(v.type)) {
        focusViolations++;
      } else if (CLIPBOARD_TYPES.includes(v.type)) {
        clipboardViolations++;
      }
    }

    return {
      focusViolations,
      focusLimit: FOCUS_VIOLATION_LIMIT,
      clipboardViolations,
      clipboardLimit: CLIPBOARD_VIOLATION_LIMIT,
    };
  }

  async listViolations(attemptId: number) {
    const violations = await this.prisma.attemptViolation.findMany({
      where: { attemptId },
      orderBy: { occurredAt: 'asc' },
      select: {
        type: true,
        counted: true,
        occurredAt: true,
      },
    });

    return violations.map((v) => ({
      type: v.type,
      group: getViolationGroup(v.type),
      counted: v.counted,
      occurredAt: v.occurredAt.toISOString(),
    }));
  }

  async recordViolation(userId: number, attemptId: number, type: ClientViolationType) {
    const attempt = await this.prisma.attempt.findUnique({
      where: { id: attemptId },
      include: { test: true },
    });

    if (!attempt || attempt.userId !== userId) {
      throw new NotFoundException(MSG_ATTEMPT_NOT_FOUND);
    }

    await this.attemptStateService.assertAcceptingRequests(attempt);

    const group = getViolationGroup(type as ViolationType);
    const limit = group === 'FOCUS' ? FOCUS_VIOLATION_LIMIT : CLIPBOARD_VIOLATION_LIMIT;
    const groupTypes = group === 'FOCUS' ? FOCUS_TYPES : CLIPBOARD_TYPES;
    const now = this.clock.now();

    // 2-second deduplication: check last counted violation of this group
    const lastCounted = await this.prisma.attemptViolation.findFirst({
      where: {
        attemptId,
        counted: true,
        type: { in: groupTypes },
      },
      orderBy: { occurredAt: 'desc' },
    });

    let counted = true;
    if (lastCounted) {
      const diffMs = now.getTime() - lastCounted.occurredAt.getTime();
      if (diffMs < VIOLATION_DEDUPE_SECONDS * 1000) {
        counted = false;
      }
    }

    const result = await this.prisma.$transaction(async (tx) => {
      // Record violation
      await tx.attemptViolation.create({
        data: {
          attemptId,
          type: type as ViolationType,
          counted,
          occurredAt: now,
        },
      });

      // Recalculate counted violations
      const countedViolations = await tx.attemptViolation.findMany({
        where: { attemptId, counted: true },
        select: { type: true },
      });

      let focusViolations = 0;
      let clipboardViolations = 0;

      for (const v of countedViolations) {
        if (FOCUS_TYPES.includes(v.type)) {
          focusViolations++;
        } else if (CLIPBOARD_TYPES.includes(v.type)) {
          clipboardViolations++;
        }
      }

      const currentCount = group === 'FOCUS' ? focusViolations : clipboardViolations;
      const shouldTerminate = counted && currentCount >= limit;

      let terminated = false;
      let terminationPayload: { score: number; label: string; terminationReason: string } | null = null;

      if (shouldTerminate) {
        const terminationReason = group === 'FOCUS' ? REASON_FOCUS_LIMIT : REASON_CLIPBOARD_LIMIT;

        let score = 0;
        if (attempt.test.type === TestType.MCQ) {
          const scored = await this.scoringService.scoreMcqFromSaved(tx, attemptId);
          score = scored.score;
        } else {
          const scored = await this.scoringService.scoreCoding(tx, attemptId);
          score = scored.score;
        }

        const updateResult = await tx.attempt.updateMany({
          where: { id: attemptId, status: AttemptStatus.IN_PROGRESS },
          data: {
            status: AttemptStatus.TERMINATED,
            terminatedAt: now,
            terminationReason,
            score,
          },
        });

        if (updateResult.count > 0) {
          terminated = true;
          terminationPayload = {
            score,
            label: terminatedLabel(score),
            terminationReason,
          };
        }
      }

      let warning: string | null = null;
      if (!terminated && counted) {
        if (group === 'FOCUS') {
          warning = WARNING_FOCUS_1;
        } else if (group === 'CLIPBOARD') {
          if (clipboardViolations === 1) {
            warning = WARNING_CLIPBOARD_1;
          } else if (clipboardViolations === 2) {
            warning = WARNING_CLIPBOARD_2;
          }
        }
      }

      return {
        type,
        group,
        counted,
        focusViolations,
        focusLimit: FOCUS_VIOLATION_LIMIT,
        clipboardViolations,
        clipboardLimit: CLIPBOARD_VIOLATION_LIMIT,
        terminated,
        warning,
        result: terminationPayload,
      };
    });

    this.logger.log('violation recorded');
    if (result.terminated) {
      this.logger.log('attempt terminated');
    }

    return result;
  }
}

