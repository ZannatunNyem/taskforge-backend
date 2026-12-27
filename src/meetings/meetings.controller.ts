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

import { MeetingsService } from './meetings.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { AdminGuard } from '../users/admin.guard';
import { DemoReadOnlyGuard } from '../auth/guards/demo-read-only/demo-read-only.guard';

type AuthenticatedRequest = Request & {
  user: {
    id: string;
    role: string;
  };
};

@Controller('meetings')
@UseGuards(JwtAuthGuard)
export class MeetingsController {
  constructor(private meetingsService: MeetingsService) {}

  @Get()
  findAll(@Req() req: AuthenticatedRequest) {
    return this.meetingsService.findAll(req.user.id, req.user.role);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.meetingsService.findOne(id, req.user.id, req.user.role);
  }

  @Post()
  @UseGuards(AdminGuard, DemoReadOnlyGuard)
  create(
    @Body()
    body: {
      title: string;
      description?: string;
      agenda?: string;
      startAt: string;
      endAt: string;
      location?: string;
      meetingLink?: string;
      attendeeIds?: string[];
    },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.meetingsService.create(body, req.user.id);
  }

  @Patch(':id')
  @UseGuards(AdminGuard, DemoReadOnlyGuard)
  update(
    @Param('id') id: string,
    @Body()
    body: {
      title?: string;
      description?: string;
      agenda?: string;
      startAt?: string;
      endAt?: string;
      location?: string | null;
      meetingLink?: string | null;
      status?: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
    },
  ) {
    return this.meetingsService.update(id, body);
  }

  @Delete(':id')
  @UseGuards(AdminGuard, DemoReadOnlyGuard)
  delete(@Param('id') id: string) {
    return this.meetingsService.delete(id);
  }

  @Post(':id/attendees')
  @UseGuards(AdminGuard, DemoReadOnlyGuard)
  addAttendee(
    @Param('id') meetingId: string,
    @Body() body: { userId: string },
  ) {
    return this.meetingsService.addAttendee(meetingId, body.userId);
  }

  @Delete(':id/attendees/:userId')
  @UseGuards(AdminGuard, DemoReadOnlyGuard)
  removeAttendee(
    @Param('id') meetingId: string,
    @Param('userId') userId: string,
  ) {
    return this.meetingsService.removeAttendee(meetingId, userId);
  }

  @Patch(':id/respond')
  respond(
    @Param('id') meetingId: string,
    @Body() body: { status: 'ACCEPTED' | 'DECLINED' },
    @Req() req: AuthenticatedRequest,
  ) {
    return this.meetingsService.respond(meetingId, req.user.id, body.status);
  }
}
