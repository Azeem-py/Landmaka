import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from './roles.decorator.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // If no specific roles required, allow through
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.role) {
      throw new ForbiddenException(
        'Access denied: endpoint requires role permissions, but no authenticated user role was identified.',
      );
    }

    const userRole = String(user.role).trim().toUpperCase();
    const isAuthorized = requiredRoles.some((role) => {
      const normalizedRole = String(role).trim().toUpperCase();
      return (
        normalizedRole === userRole ||
        (userRole === 'SUPERADMIN' && normalizedRole === 'ADMIN')
      );
    });

    if (!isAuthorized) {
      throw new ForbiddenException(
        `Access denied: role '${user.role}' does not have sufficient permissions to access this resource. Required: [${requiredRoles.join(', ')}].`,
      );
    }

    return true;
  }
}
