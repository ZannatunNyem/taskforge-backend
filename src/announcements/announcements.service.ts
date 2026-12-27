import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AnnouncementPriority, UserRole } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

interface CreateAnnouncementData {
  title: string;
  content: string;
  priority?: AnnouncementPriority;
  userIds?: string[];
  roles?: UserRole[];
  publishedAt?: string | null;
  expiresAt?: string | null;
}

interface UpdateAnnouncementData {
  title?: string;
  content?: string;
  priority?: AnnouncementPriority;
  userIds?: string[];
  roles?: UserRole[];
  publishedAt?: string | null;
  expiresAt?: string | null;
}

@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  private readonly includeDetails = {
    createdBy: {
      select: {
        id: true,
        name: true,
        email: true,
      },
    },
    recipients: {
      select: {
        id: true,
        userId: true,
        readAt: true,
        acknowledgedAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
    },
  };

  private validateDates(
    publishedAt?: string | null,
    expiresAt?: string | null,
  ) {
    const published = publishedAt ? new Date(publishedAt) : null;
    const expires = expiresAt ? new Date(expiresAt) : null;

    if (published && Number.isNaN(published.getTime())) {
      throw new BadRequestException('Invalid published date.');
    }

    if (expires && Number.isNaN(expires.getTime())) {
      throw new BadRequestException('Invalid expiry date.');
    }

    if (published && expires && expires <= published) {
      throw new BadRequestException(
        'Expiry date must be later than publication date.',
      );
    }

    return { published, expires };
  }

  private async resolveRecipientIds(
    userIds: string[] = [],
    roles: UserRole[] = [],
  ): Promise<string[]> {
    const selectedIds = new Set(userIds);

    if (roles.length > 0) {
      const users = await this.prisma.user.findMany({
        where: {
          isActive: true,
          role: { in: roles },
        },
        select: { id: true },
      });

      for (const user of users) {
        selectedIds.add(user.id);
      }
    }

    if (selectedIds.size === 0) {
      throw new BadRequestException('Select at least one recipient or role.');
    }

    const validUsers = await this.prisma.user.findMany({
      where: {
        id: { in: [...selectedIds] },
        isActive: true,
      },
      select: { id: true },
    });

    if (validUsers.length !== selectedIds.size) {
      throw new BadRequestException(
        'One or more selected users are invalid or inactive.',
      );
    }

    return validUsers.map((user) => user.id);
  }

  private async notifyRecipients(
    userIds: string[],
    announcementId: string,
    title: string,
  ) {
    await this.notificationsService.createForUsers(userIds, {
      title: 'New announcement',
      message: `A new announcement has been published: "${title}".`,
      type: 'ANNOUNCEMENT',
      entityType: 'ANNOUNCEMENT',
      entityId: announcementId,
    });
  }

  async findAll(userId: string, role: UserRole) {
    const now = new Date();

    const where =
      role === UserRole.ADMIN
        ? {}
        : {
            recipients: {
              some: { userId },
            },
            publishedAt: { lte: now },
            OR: [{ expiresAt: null }, { expiresAt: { gte: now } }],
          };

    return this.prisma.announcement.findMany({
      where,
      include: this.includeDetails,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, userId: string, role: UserRole) {
    const announcement = await this.prisma.announcement.findUnique({
      where: { id },
      include: this.includeDetails,
    });

    if (!announcement) {
      throw new NotFoundException('Announcement not found.');
    }

    if (
      role !== UserRole.ADMIN &&
      !announcement.recipients.some((recipient) => recipient.userId === userId)
    ) {
      throw new ForbiddenException(
        'You are not allowed to view this announcement.',
      );
    }

    return announcement;
  }

  async create(data: CreateAnnouncementData, adminId: string) {
    if (!data.title?.trim() || !data.content?.trim()) {
      throw new BadRequestException('Title and content are required.');
    }

    const recipientIds = await this.resolveRecipientIds(
      data.userIds,
      data.roles,
    );

    const { published, expires } = this.validateDates(
      data.publishedAt,
      data.expiresAt,
    );

    const announcement = await this.prisma.announcement.create({
      data: {
        title: data.title.trim(),
        content: data.content.trim(),
        priority: data.priority ?? AnnouncementPriority.NORMAL,
        createdById: adminId,
        publishedAt: published,
        expiresAt: expires,
        recipients: {
          create: recipientIds.map((userId) => ({ userId })),
        },
      },
      include: this.includeDetails,
    });

    const isPublished = published !== null && published <= new Date();

    if (isPublished) {
      await this.notifyRecipients(
        recipientIds.filter((userId) => userId !== adminId),
        announcement.id,
        announcement.title,
      );
    }

    return announcement;
  }

  async update(id: string, data: UpdateAnnouncementData) {
    const existing = await this.prisma.announcement.findUnique({
      where: { id },
      include: {
        recipients: {
          select: { userId: true },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Announcement not found.');
    }

    if (data.title !== undefined && !data.title.trim()) {
      throw new BadRequestException('Title cannot be empty.');
    }

    if (data.content !== undefined && !data.content.trim()) {
      throw new BadRequestException('Content cannot be empty.');
    }

    const publishedAt =
      data.publishedAt !== undefined
        ? data.publishedAt
        : (existing.publishedAt?.toISOString() ?? null);

    const expiresAt =
      data.expiresAt !== undefined
        ? data.expiresAt
        : (existing.expiresAt?.toISOString() ?? null);

    const { published, expires } = this.validateDates(publishedAt, expiresAt);

    const recipientsChanged =
      data.userIds !== undefined || data.roles !== undefined;

    let recipientIds: string[] | undefined;

    if (recipientsChanged) {
      recipientIds = await this.resolveRecipientIds(
        data.userIds ?? [],
        data.roles ?? [],
      );
    }

    const updatedAnnouncement = await this.prisma.$transaction(async (tx) => {
      if (recipientsChanged && recipientIds) {
        await tx.announcementRecipient.deleteMany({
          where: { announcementId: id },
        });

        await tx.announcementRecipient.createMany({
          data: recipientIds.map((userId) => ({
            announcementId: id,
            userId,
          })),
        });
      }

      return tx.announcement.update({
        where: { id },
        data: {
          ...(data.title !== undefined && {
            title: data.title.trim(),
          }),
          ...(data.content !== undefined && {
            content: data.content.trim(),
          }),
          ...(data.priority !== undefined && {
            priority: data.priority,
          }),
          ...(data.publishedAt !== undefined && {
            publishedAt: published,
          }),
          ...(data.expiresAt !== undefined && {
            expiresAt: expires,
          }),
        },
        include: this.includeDetails,
      });
    });

    const now = new Date();
    const wasPublished =
      existing.publishedAt !== null && existing.publishedAt <= now;
    const isPublished = published !== null && published <= now;

    if (isPublished) {
      const previousRecipientIds = new Set(
        existing.recipients.map((recipient) => recipient.userId),
      );

      let usersToNotify: string[] = [];

      if (!wasPublished) {
        usersToNotify =
          recipientIds ??
          existing.recipients.map((recipient) => recipient.userId);
      } else if (recipientsChanged && recipientIds) {
        usersToNotify = recipientIds.filter(
          (userId) => !previousRecipientIds.has(userId),
        );
      }

      if (usersToNotify.length > 0) {
        await this.notifyRecipients(
          usersToNotify,
          updatedAnnouncement.id,
          updatedAnnouncement.title,
        );
      }
    }

    return updatedAnnouncement;
  }

  async delete(id: string) {
    const existing = await this.prisma.announcement.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException('Announcement not found.');
    }

    return this.prisma.announcement.delete({
      where: { id },
    });
  }

  async markAsRead(id: string, userId: string) {
    await this.findOne(id, userId, UserRole.EMPLOYEE);

    return this.prisma.announcementRecipient.update({
      where: {
        announcementId_userId: {
          announcementId: id,
          userId,
        },
      },
      data: { readAt: new Date() },
    });
  }

  async acknowledge(id: string, userId: string) {
    await this.findOne(id, userId, UserRole.EMPLOYEE);

    return this.prisma.announcementRecipient.update({
      where: {
        announcementId_userId: {
          announcementId: id,
          userId,
        },
      },
      data: {
        readAt: new Date(),
        acknowledgedAt: new Date(),
      },
    });
  }
}
