import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  private setCookie(res: Response, token: string) {
    res.cookie('taskforge_token', token, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      maxAge: 24 * 60 * 60 * 1000,
      path: '/',
    });
  }

  @Post('login')
  async login(
    @Body() body: { email: string; password: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(body.email, body.password);

    this.setCookie(res, result.token);

    return { user: result.user };
  }

  @Post('demo')
  async demoLogin(@Res({ passthrough: true }) res: Response) {
    const result = await this.authService.demoLogin();

    this.setCookie(res, result.token);

    return { user: result.user };
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('taskforge_token', {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
    });

    return { message: 'Logged out successfully' };
  }

  @Get('me')
  async getMe(@Req() req: Request) {
    const token = req.cookies?.taskforge_token;

    if (!token) {
      throw new UnauthorizedException('Not logged in');
    }

    return this.authService.getCurrentUser(token);
  }
}
