import { CanActivate, ConflictException, ExecutionContext, Injectable } from '@nestjs/common';
import { AttemptStatus } from '@prisma/client';
import { ATTEMPT_SESSION_HEADER, MSG_OTHER_SESSION } from '../../common/constants';
import { PrismaService } from '../../prisma/prisma.service';

export { MSG_OTHER_SESSION };


/**
 * Owner: Esmaeel (Task 3). API.md 19.4.
 * Compares X-Attempt-Session with attempt.sessionKey → 409 MSG_OTHER_SESSION.
 * Only applies when the attempt is IN_PROGRESS and owned by the requesting user.
 */
@Injectable()
export class AttemptSessionGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const rawAttemptId = req.params?.attemptId;
    const attemptId = Number(rawAttemptId);

    if (!attemptId || isNaN(attemptId)) {
      return true;
    }

    const userId = req.user?.sub;
    if (!userId) {
      return true;
    }

    const attempt = await this.prisma.attempt.findUnique({
      where: { id: attemptId },
      select: { userId: true, status: true, sessionKey: true },
    });

    if (!attempt || attempt.userId !== userId) {
      return true;
    }

    if (attempt.status === AttemptStatus.IN_PROGRESS) {
      const headerKey = req.headers[ATTEMPT_SESSION_HEADER] ?? req.headers['x-attempt-session'];
      if (!headerKey || typeof headerKey !== 'string' || headerKey.trim() !== attempt.sessionKey) {
        throw new ConflictException(MSG_OTHER_SESSION);
      }
    }

    return true;
  }
}

