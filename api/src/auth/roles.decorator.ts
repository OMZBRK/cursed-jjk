import { SetMetadata } from '@nestjs/common';
import type { Role } from '@prisma/client';

export const ROLES_KEY = 'roles';

/**
 * Restricts a route to the listed roles. Consumed by `RolesGuard`; use it
 * together with `JwtAuthGuard` so that `request.user.role` is populated.
 * ADMIN is always allowed.
 *
 *   @UseGuards(JwtAuthGuard, RolesGuard)
 *   @Roles('STAFF')
 */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
