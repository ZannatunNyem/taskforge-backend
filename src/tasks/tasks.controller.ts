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

import { TasksService } from './tasks.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { DemoReadOnlyGuard } from '../auth/guards/demo-read-only/demo-read-only.guard';
import { AdminGuard } from '../users/admin.guard';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    role: string;
  };
}

@Controller('tasks')
@UseGuards(JwtAuthGuard, DemoReadOnlyGuard)
export class TasksController {
  constructor(private tasksService: TasksService) {}

  @Get('project/:projectId')
  findByProject(
    @Param('projectId') projectId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.tasksService.findByProject(
      projectId,
      req.user.id,
      req.user.role,
    );
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.tasksService.findOne(id, req.user.id, req.user.role);
  }

  @Post('project/:projectId')
  @UseGuards(AdminGuard)
  create(
    @Param('projectId') projectId: string,
    @Body()
    body: {
      title: string;
      description?: string;
      category?: string;
      priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
      status?: 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'COMPLETED' | 'BLOCKED';
      assignedToId?: string;
      parentTaskId?: string;
      startDate?: string;
      dueDate?: string;
    },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.tasksService.create(projectId, body, req.user.id);
  }

  @Patch(':id')
  @UseGuards(AdminGuard)
  update(
    @Param('id') id: string,
    @Body()
    body: {
      title?: string;
      description?: string;
      category?: string;
      status?: 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'COMPLETED' | 'BLOCKED';
      priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
      assignedToId?: string | null;
      startDate?: string | null;
      dueDate?: string | null;
    },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.tasksService.update(id, body, req.user.id);
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  delete(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.tasksService.delete(id, req.user.id);
  }
}
