import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';

import { ProjectsService } from './projects.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { DemoReadOnlyGuard } from '../auth/guards/demo-read-only/demo-read-only.guard';
import { AdminGuard } from '../users/admin.guard';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    role: string;
  };
}

@Controller('projects')
@UseGuards(JwtAuthGuard, DemoReadOnlyGuard)
export class ProjectsController {
  constructor(private projectsService: ProjectsService) {}

  @Get()
  findAll(@Req() req: AuthenticatedRequest) {
    return this.projectsService.findAll(req.user.id, req.user.role);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.projectsService.findOne(id, req.user.id, req.user.role);
  }

  @Post()
  @UseGuards(AdminGuard)
  create(
    @Body()
    body: {
      name: string;
      description?: string;
      status?: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED';
      startDate?: string;
      dueDate?: string;
    },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.projectsService.create(body, req.user.id);
  }

  @Patch(':id')
  @UseGuards(AdminGuard)
  update(
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      description?: string;
      status?: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED';
      startDate?: string;
      dueDate?: string;
    },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.projectsService.update(id, body, req.user.id);
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  delete(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.projectsService.delete(id, req.user.id);
  }

  @Post(':id/members')
  @UseGuards(AdminGuard)
  addMember(
    @Param('id') projectId: string,
    @Body() body: { userId: string },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.projectsService.addMember(projectId, body.userId, req.user.id);
  }

  @Delete(':id/members/:userId')
  @UseGuards(AdminGuard)
  removeMember(
    @Param('id') projectId: string,
    @Param('userId') userId: string,
  ) {
    return this.projectsService.removeMember(projectId, userId);
  }
}
