import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '@prisma/client';
import type { RequestUser } from './current-user.decorator';
import { ROLES_KEY } from './roles.decorator';

/** Plain role check for routes annotated with `@Roles(...)`. ADMIN passes every check. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!roles?.length) return true;

    const user = context.switchToHttp().getRequest<{ user?: RequestUser }>()
      .user;
    if (!user) {
      throw new ForbiddenException('Authentication required.');
    }
    if (user.role === 'ADMIN' || roles.includes(user.role)) return true;
    throw new ForbiddenException(
      `This action requires one of the following roles: ${roles.join(', ')}.`,
    );
  }
}
