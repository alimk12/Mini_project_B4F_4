import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { MSG_PLEASE_SIGN_IN } from '../../common/constants';
import { JwtPayload } from '../jwt-payload.interface';

/**
 * Owner: Esmaeel (Task 3, Part B).
 * Verifies the Bearer token with JwtService, puts the payload on request.user,
 * and throws 401 MSG_PLEASE_SIGN_IN otherwise.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const authHeader = req.headers?.authorization;

    if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException(MSG_PLEASE_SIGN_IN);
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedException(MSG_PLEASE_SIGN_IN);
    }

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
      req.user = payload;
      return true;
    } catch {
      throw new UnauthorizedException(MSG_PLEASE_SIGN_IN);
    }
  }
}

