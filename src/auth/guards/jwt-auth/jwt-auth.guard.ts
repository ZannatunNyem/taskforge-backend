import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { AuthService } from '../../auth.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<
        Request & { user?: Awaited<ReturnType<AuthService['getCurrentUser']>> }
      >();

    const token = request.cookies?.taskforge_token;

    if (!token) {
      throw new UnauthorizedException('Please log in first');
    }

    request.user = await this.authService.getCurrentUser(token);

    return true;
  }
}
