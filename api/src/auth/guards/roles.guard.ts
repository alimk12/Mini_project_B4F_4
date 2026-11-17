import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { MSG_FORBIDDEN } from '../../common/constants';
import { ROLES_KEY } from '../decorators/roles.decorator';

/**
 * Owner: Esmaeel (Task 3, Part B).
 * Reads @Roles() with Reflector, throws 403 MSG_FORBIDDEN
 * when the user's role does not match.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest();
    const user = req.user;

    if (!user || !user.role || !requiredRoles.includes(user.role)) {
      throw new ForbiddenException(MSG_FORBIDDEN);
    }

    return true;
  }
}

