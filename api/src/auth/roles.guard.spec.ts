import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

function ctx(user?: { role: string }): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  function guard(roles: string[] | undefined) {
    const reflector = { getAllAndOverride: jest.fn(() => roles) };
    return new RolesGuard(reflector as unknown as Reflector);
  }

  it('lets everything through without @Roles', () => {
    expect(guard(undefined).canActivate(ctx({ role: 'PLAYER' }))).toBe(true);
  });

  it('allows a listed role and ADMIN', () => {
    expect(guard(['STAFF']).canActivate(ctx({ role: 'STAFF' }))).toBe(true);
    expect(guard(['STAFF']).canActivate(ctx({ role: 'ADMIN' }))).toBe(true);
  });

  it('refuses other roles and anonymous requests', () => {
    expect(() => guard(['STAFF']).canActivate(ctx({ role: 'PLAYER' }))).toThrow(
      ForbiddenException,
    );
    expect(() => guard(['STAFF']).canActivate(ctx())).toThrow(ForbiddenException);
  });
});
