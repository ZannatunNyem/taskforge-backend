import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class MeetingsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  private meetingInclude = {
    createdBy: {
      select: { id: true, name: true, email: true },
    },
    attendees: {
      include: {
        user: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
    },
  };

  async findAll(userId: string, role: string) {
    return this.prisma.meeting.findMany({
      where: role === 'ADMIN' ? {} : { attendees: { some: { userId } } },
      include: this.meetingInclude,
      orderBy: { startAt: 'asc' },
    });
  }

  async findOne(id: string, userId: string, role: string) {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id },
      include: this.meetingInclude,
    });

    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }

    if (
      role !== 'ADMIN' &&
      !meeting.attendees.some((attendee) => attendee.userId === userId)
    ) {
      throw new ForbiddenException('You are not invited to this meeting');
    }

    return meeting;
  }

  async create(
    data: {
      title: string;
      description?: string;
      agenda?: string;
      startAt: string;
      endAt: string;
      location?: string;
      meetingLink?: string;
      attendeeIds?: string[];
    },
    userId: string,
  ) {
    const startAt = new Date(data.startAt);
    const endAt = new Date(data.endAt);

    this.validateDates(startAt, endAt);

    const attendeeIds = [...new Set(data.attendeeIds ?? [])];

    const users = await this.prisma.user.findMany({
      where: { id: { in: attendeeIds }, isActive: true },
      select: { id: true },
    });

    if (users.length !== attendeeIds.length) {
      throw new BadRequestException(
        'One or more invited users do not exist or are inactive',
      );
    }

    const meeting = await this.prisma.meeting.create({
      data: {
        title: data.title,
        description: data.description,
        agenda: data.agenda,
        startAt,
        endAt,
        location: data.location,
        meetingLink: data.meetingLink,
        createdById: userId,
        attendees: {
          create: attendeeIds.map((id) => ({
            userId: id,
          })),
        },
      },
      include: this.meetingInclude,
    });

    const recipients = attendeeIds.filter((id) => id !== userId);

    if (recipients.length > 0) {
      await this.notifications.createForUsers(recipients, {
        title: 'Meeting invitation',
        message: `You have been invited to "${meeting.title}".`,
        type: 'MEETING_INVITATION',
        entityType: 'MEETING',
        entityId: meeting.id,
      });
    }

    return meeting;
  }

  async update(
    id: string,
    data: {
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
    const existing = await this.prisma.meeting.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Meeting not found');
    }

    const startAt = data.startAt ? new Date(data.startAt) : existing.startAt;
    const endAt = data.endAt ? new Date(data.endAt) : existing.endAt;

    this.validateDates(startAt, endAt);

    return this.prisma.meeting.update({
      where: { id },
      data: {
        title: data.title,
        description: data.description,
        agenda: data.agenda,
        startAt,
        endAt,
        location: data.location,
        meetingLink: data.meetingLink,
        status: data.status,
      },
      include: this.meetingInclude,
    });
  }

  async delete(id: string) {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id },
    });

    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }

    await this.prisma.meeting.delete({
      where: { id },
    });

    return { message: 'Meeting deleted successfully' };
  }

  async addAttendee(meetingId: string, userId: string) {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id: meetingId },
    });

    if (!meeting) {
      throw new NotFoundException('Meeting not found');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || !user.isActive) {
      throw new NotFoundException('Active user not found');
    }

    const existing = await this.prisma.meetingAttendee.findUnique({
      where: {
        meetingId_userId: { meetingId, userId },
      },
    });

    if (existing) {
      throw new ConflictException('User is already invited');
    }

    const attendee = await this.prisma.meetingAttendee.create({
      data: { meetingId, userId },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    await this.notifications.createForUsers([userId], {
      title: 'Meeting invitation',
      message: `You have been invited to "${meeting.title}".`,
      type: 'MEETING_INVITATION',
      entityType: 'MEETING',
      entityId: meetingId,
    });

    return attendee;
  }

  async removeAttendee(meetingId: string, userId: string) {
    const attendee = await this.prisma.meetingAttendee.findUnique({
      where: {
        meetingId_userId: { meetingId, userId },
      },
    });

    if (!attendee) {
      throw new NotFoundException('Meeting invitation not found');
    }

    await this.prisma.meetingAttendee.delete({
      where: { id: attendee.id },
    });

    return { message: 'Meeting invitation removed successfully' };
  }

  async respond(
    meetingId: string,
    userId: string,
    status: 'ACCEPTED' | 'DECLINED',
  ) {
    const attendee = await this.prisma.meetingAttendee.findUnique({
      where: {
        meetingId_userId: { meetingId, userId },
      },
    });

    if (!attendee) {
      throw new NotFoundException('Meeting invitation not found');
    }

    return this.prisma.meetingAttendee.update({
      where: { id: attendee.id },
      data: { attendanceStatus: status },
    });
  }

  private validateDates(startAt: Date, endAt: Date) {
    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
      throw new BadRequestException('Invalid meeting date');
    }

    if (endAt <= startAt) {
      throw new BadRequestException(
        'Meeting end time must be after start time',
      );
    }
  }
}
