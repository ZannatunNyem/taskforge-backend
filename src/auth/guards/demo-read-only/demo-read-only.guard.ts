import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Request } from 'express';

@Injectable()
export class DemoReadOnlyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<
      Request & {
        user?: { demo?: boolean };
      }
    >();

    const isDemoUser = request.user?.demo === true;
    const method = request.method;

    if (isDemoUser && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      throw new ForbiddenException('Demo accounts have read-only access.');
    }

    return true;
  }
}
