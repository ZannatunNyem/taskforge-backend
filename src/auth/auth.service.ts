import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  private async createSession(user: any, demo = false) {
    const token = await this.jwtService.signAsync({
      sub: user.id,
      role: user.role,
      demo,
    });

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImage: user.profileImage,
      },
    };
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);

    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.createSession(user);
  }

  async demoLogin() {
    if (process.env.DEMO_MODE !== 'true') {
      throw new ForbiddenException('Demo mode is disabled');
    }

    const email = process.env.DEMO_ADMIN_EMAIL;

    if (!email) {
      throw new ForbiddenException('Demo admin is not configured');
    }

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.isActive || user.role !== 'ADMIN') {
      throw new UnauthorizedException('Demo admin is unavailable');
    }

    return this.createSession(user, true);
  }

  async getCurrentUser(token: string) {
    try {
      const payload = await this.jwtService.verifyAsync(token);

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          profileImage: true,
          isActive: true,
        },
      });

      if (!user || !user.isActive) {
        throw new UnauthorizedException();
      }

      return { ...user, demo: payload.demo === true };
    } catch {
      throw new UnauthorizedException('Invalid or expired session');
    }
  }
}
