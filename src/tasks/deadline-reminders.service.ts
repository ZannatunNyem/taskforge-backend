import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { NotificationType, TaskStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class DeadlineRemindersService {
  private readonly logger = new Logger(DeadlineRemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron('0 9 * * *', {
    timeZone: 'Asia/Dhaka',
  })
  async sendDeadlineReminders() {
    const now = new Date();

    // Calculate today's boundaries in Bangladesh time.
    const dhakaNow = new Date(now.getTime() + 6 * 60 * 60 * 1000);

    const startOfDay = new Date(
      Date.UTC(
        dhakaNow.getUTCFullYear(),
        dhakaNow.getUTCMonth(),
        dhakaNow.getUTCDate(),
      ) -
        6 * 60 * 60 * 1000,
    );

    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

    const tasks = await this.prisma.task.findMany({
      where: {
        dueDate: {
          gte: startOfDay,
          lt: endOfDay,
        },
        assignedToId: { not: null },
        status: { not: TaskStatus.COMPLETED },
      },
      select: {
        id: true,
        title: true,
        assignedToId: true,
      },
    });

    for (const task of tasks) {
      const userId = task.assignedToId;

      if (!userId) continue;

      const existingNotification = await this.prisma.notification.findFirst({
        where: {
          userId,
          entityId: task.id,
          type: NotificationType.DEADLINE_REMINDER,
          createdAt: {
            gte: startOfDay,
            lt: endOfDay,
          },
        },
      });

      if (existingNotification) continue;

      await this.notifications.createForUsers([userId], {
        title: 'Task deadline today',
        message: `Your task "${task.title}" is due today.`,
        type: NotificationType.DEADLINE_REMINDER,
        entityType: 'TASK',
        entityId: task.id,
      });
    }

    this.logger.log(
      `Deadline reminder check completed. ${tasks.length} tasks due today.`,
    );
  }
}
