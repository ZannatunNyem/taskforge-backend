import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { NotificationType } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class AnnouncementsSchedulerService {
  private readonly logger = new Logger(AnnouncementsSchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron('0 * * * * *', {
    timeZone: 'Asia/Dhaka',
    waitForCompletion: true,
  })
  async publishScheduledNotifications() {
    const now = new Date();

    const announcements = await this.prisma.announcement.findMany({
      where: {
        publishedAt: {
          not: null,
          lte: now,
        },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      include: {
        recipients: {
          select: {
            userId: true,
          },
        },
      },
    });

    for (const announcement of announcements) {
      const userIds = announcement.recipients.map(
        (recipient) => recipient.userId,
      );

      if (userIds.length === 0) continue;

      const existingNotifications = await this.prisma.notification.findMany({
        where: {
          userId: { in: userIds },
          entityType: 'ANNOUNCEMENT',
          entityId: announcement.id,
          type: NotificationType.ANNOUNCEMENT,
        },
        select: {
          userId: true,
        },
      });

      const alreadyNotified = new Set(
        existingNotifications.map((notification) => notification.userId),
      );

      const pendingUserIds = userIds.filter(
        (userId) => !alreadyNotified.has(userId),
      );

      if (pendingUserIds.length === 0) continue;

      await this.notifications.createForUsers(pendingUserIds, {
        title: 'New announcement',
        message: announcement.title,
        type: NotificationType.ANNOUNCEMENT,
        entityType: 'ANNOUNCEMENT',
        entityId: announcement.id,
      });

      this.logger.log(
        `Announcement ${announcement.id}: notified ${pendingUserIds.length} recipient(s).`,
      );
    }
  }
}
