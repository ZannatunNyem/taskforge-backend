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

import { CommentsService } from './comments.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { DemoReadOnlyGuard } from '../auth/guards/demo-read-only/demo-read-only.guard';

type AuthenticatedRequest = Request & {
  user: {
    id: string;
    role: string;
  };
};

@Controller('comments')
@UseGuards(JwtAuthGuard, DemoReadOnlyGuard)
export class CommentsController {
  constructor(private commentsService: CommentsService) {}

  @Get('task/:taskId')
  findByTask(
    @Param('taskId') taskId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.commentsService.findByTask(taskId, req.user.id, req.user.role);
  }

  @Post('task/:taskId')
  create(
    @Param('taskId') taskId: string,
    @Body() body: { content: string },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.commentsService.create(
      taskId,
      req.user.id,
      body.content,
      req.user.role,
    );
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() body: { content: string },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.commentsService.update(
      id,
      req.user.id,
      body.content,
      req.user.role,
    );
  }

  @Delete(':id')
  delete(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.commentsService.delete(id, req.user.id, req.user.role);
  }
}
