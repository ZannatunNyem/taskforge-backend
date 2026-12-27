import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { UserRole } from '../generated/prisma/client.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { DemoReadOnlyGuard } from '../auth/guards/demo-read-only/demo-read-only.guard';

import { AdminGuard } from '../users/admin.guard';
import { AnnouncementsService } from './announcements.service';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    role: UserRole;
  };
}

@Controller('announcements')
@UseGuards(JwtAuthGuard)
export class AnnouncementsController {
  constructor(private readonly announcementsService: AnnouncementsService) {}

  @Get()
  findAll(@Req() req: AuthenticatedRequest) {
    return this.announcementsService.findAll(req.user.id, req.user.role);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.announcementsService.findOne(id, req.user.id, req.user.role);
  }

  @Post()
  @UseGuards(AdminGuard, DemoReadOnlyGuard)
  create(
    @Body() body: Parameters<AnnouncementsService['create']>[0],
    @Req() req: AuthenticatedRequest,
  ) {
    return this.announcementsService.create(body, req.user.id);
  }

  @Patch(':id')
  @UseGuards(AdminGuard, DemoReadOnlyGuard)
  update(
    @Param('id') id: string,
    @Body() body: Parameters<AnnouncementsService['update']>[1],
  ) {
    return this.announcementsService.update(id, body);
  }

  @Delete(':id')
  @UseGuards(AdminGuard, DemoReadOnlyGuard)
  delete(@Param('id') id: string) {
    return this.announcementsService.delete(id);
  }

  @Patch(':id/read')
  @UseGuards(DemoReadOnlyGuard)
  markAsRead(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.announcementsService.markAsRead(id, req.user.id);
  }

  @Patch(':id/acknowledge')
  @UseGuards(DemoReadOnlyGuard)
  acknowledge(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.announcementsService.acknowledge(id, req.user.id);
  }
}
