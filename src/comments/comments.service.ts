import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  private async checkTaskAccess(taskId: string, userId: string, role: string) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      select: {
        id: true,
        project: {
          select: {
            members: {
              where: { userId },
              select: { userId: true },
            },
          },
        },
      },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    if (role !== 'ADMIN' && task.project.members.length === 0) {
      throw new ForbiddenException('You do not have access to this project');
    }
  }

  async findByTask(taskId: string, userId: string, role: string) {
    await this.checkTaskAccess(taskId, userId, role);

    return this.prisma.taskComment.findMany({
      where: { taskId },
      include: {
        user: {
          select: { id: true, name: true, profileImage: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async create(taskId: string, userId: string, content: string, role: string) {
    await this.checkTaskAccess(taskId, userId, role);

    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: {
        assignedTo: {
          select: { id: true },
        },
        createdBy: {
          select: { id: true },
        },
      },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    const comment = await this.prisma.taskComment.create({
      data: {
        taskId,
        userId,
        content,
      },
      include: {
        user: {
          select: { id: true, name: true, profileImage: true },
        },
      },
    });

    const recipientIds = [task.assignedTo?.id, task.createdBy.id].filter(
      (id): id is string => Boolean(id) && id !== userId,
    );

    await this.notificationsService.createForUsers(recipientIds, {
      title: 'New task comment',
      message: `${comment.user.name} commented on "${task.title}".`,
      type: 'TASK_COMMENT',
      entityType: 'TASK',
      entityId: taskId,
    });

    return comment;
  }

  async update(
    commentId: string,
    userId: string,
    content: string,
    role: string,
  ) {
    const comment = await this.prisma.taskComment.findUnique({
      where: { id: commentId },
    });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    await this.checkTaskAccess(comment.taskId, userId, role);

    if (comment.userId !== userId) {
      throw new ForbiddenException('You can only edit your own comments');
    }

    return this.prisma.taskComment.update({
      where: { id: commentId },
      data: { content },
      include: {
        user: {
          select: { id: true, name: true, profileImage: true },
        },
      },
    });
  }

  async delete(commentId: string, userId: string, role: string) {
    const comment = await this.prisma.taskComment.findUnique({
      where: { id: commentId },
    });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    await this.checkTaskAccess(comment.taskId, userId, role);

    if (comment.userId !== userId) {
      throw new ForbiddenException('You can only delete your own comments');
    }

    return this.prisma.taskComment.delete({
      where: { id: commentId },
    });
  }
}
