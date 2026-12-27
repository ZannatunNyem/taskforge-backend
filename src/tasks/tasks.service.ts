import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class TasksService {
  constructor(
    private prisma: PrismaService,
    private activityLogs: ActivityLogsService,
    private notifications: NotificationsService,
  ) {}

  private async checkProjectAccess(
    projectId: string,
    userId: string,
    role: string,
  ) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        members: {
          where: { userId },
          select: { userId: true },
        },
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    if (role !== 'ADMIN' && project.members.length === 0) {
      throw new ForbiddenException('You do not have access to this project');
    }
  }

  async findByProject(projectId: string, userId: string, role: string) {
    await this.checkProjectAccess(projectId, userId, role);

    return this.prisma.task.findMany({
      where: {
        projectId,
        parentTaskId: null,
      },
      include: {
        assignedTo: {
          select: { id: true, name: true, email: true },
        },
        createdBy: {
          select: { id: true, name: true, email: true },
        },
        subtasks: {
          include: {
            assignedTo: {
              select: { id: true, name: true, email: true },
            },
          },
        },
        _count: {
          select: { comments: true, attachments: true },
        },
      },
      orderBy: { position: 'asc' },
    });
  }

  async findOne(id: string, userId: string, role: string) {
    const task = await this.prisma.task.findUnique({
      where: { id },
      select: {
        id: true,
        projectId: true,
      },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    await this.checkProjectAccess(task.projectId, userId, role);

    return this.prisma.task.findUnique({
      where: { id },
      include: {
        project: true,
        assignedTo: {
          select: { id: true, name: true, email: true },
        },
        createdBy: {
          select: { id: true, name: true, email: true },
        },
        parent: true,
        subtasks: true,
        comments: {
          include: {
            user: {
              select: { id: true, name: true },
            },
          },
        },
        attachments: true,
      },
    });
  }

  async create(
    projectId: string,
    data: {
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
    userId: string,
  ) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    if (data.parentTaskId) {
      const parent = await this.prisma.task.findUnique({
        where: { id: data.parentTaskId },
      });

      if (!parent || parent.projectId !== projectId) {
        throw new BadRequestException(
          'Parent task must belong to the same project',
        );
      }

      if (parent.parentTaskId) {
        throw new BadRequestException(
          'Subtasks cannot have their own subtasks',
        );
      }
    }

    if (data.assignedToId) {
      await this.validateProjectMember(projectId, data.assignedToId);
    }

    const positionResult = await this.prisma.task.aggregate({
      where: {
        projectId,
        parentTaskId: data.parentTaskId ?? null,
      },
      _max: { position: true },
    });

    const position = (positionResult._max.position ?? 0) + 1;

    const task = await this.prisma.task.create({
      data: {
        projectId,
        title: data.title,
        description: data.description,
        category: data.category,
        status: data.status ?? 'TODO',
        priority: data.priority ?? 'MEDIUM',
        assignedToId: data.assignedToId,
        parentTaskId: data.parentTaskId,
        createdById: userId,
        startDate: data.startDate ? new Date(data.startDate) : undefined,
        dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
        position,
      },
      include: {
        assignedTo: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    await this.activityLogs.create({
      actorId: userId,
      action: data.parentTaskId ? 'CREATED_SUBTASK' : 'CREATED',
      entityType: 'TASK',
      entityId: task.id,
    });

    if (data.assignedToId && data.assignedToId !== userId) {
      await this.notifications.createForUsers([data.assignedToId], {
        title: 'New task assigned',
        message: `You have been assigned to "${task.title}".`,
        type: 'TASK_ASSIGNED',
        entityType: 'TASK',
        entityId: task.id,
      });
    }

    return task;
  }

  async update(
    id: string,
    data: {
      title?: string;
      description?: string;
      category?: string;
      status?: 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'COMPLETED' | 'BLOCKED';
      priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
      assignedToId?: string | null;
      startDate?: string | null;
      dueDate?: string | null;
    },
    userId: string,
  ) {
    const task = await this.findOne(id, userId, 'ADMIN');

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    if (data.assignedToId) {
      await this.validateProjectMember(task.projectId, data.assignedToId);
    }

    const assignmentChanged =
      data.assignedToId !== undefined &&
      data.assignedToId !== task.assignedToId;

    const updatedTask = await this.prisma.task.update({
      where: { id },
      data: {
        title: data.title,
        description: data.description,
        category: data.category,
        status: data.status,
        priority: data.priority,
        assignedToId: data.assignedToId,
        startDate:
          data.startDate === null
            ? null
            : data.startDate
              ? new Date(data.startDate)
              : undefined,
        dueDate:
          data.dueDate === null
            ? null
            : data.dueDate
              ? new Date(data.dueDate)
              : undefined,
      },
    });

    await this.activityLogs.create({
      actorId: userId,
      action: 'UPDATED',
      entityType: 'TASK',
      entityId: id,
    });

    if (
      assignmentChanged &&
      data.assignedToId &&
      data.assignedToId !== userId
    ) {
      await this.notifications.createForUsers([data.assignedToId], {
        title: 'Task assigned to you',
        message: `You have been assigned to "${updatedTask.title}".`,
        type: 'TASK_ASSIGNED',
        entityType: 'TASK',
        entityId: id,
      });
    } else if (
      !assignmentChanged &&
      task.assignedToId &&
      task.assignedToId !== userId
    ) {
      await this.notifications.createForUsers([task.assignedToId], {
        title: 'Task updated',
        message: `The task "${updatedTask.title}" has been updated.`,
        type: 'TASK_UPDATED',
        entityType: 'TASK',
        entityId: id,
      });
    }

    return updatedTask;
  }

  async delete(id: string, userId: string) {
    const task = await this.findOne(id, userId, 'ADMIN');

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    const deletedTask = await this.prisma.task.delete({
      where: { id },
    });

    await this.activityLogs.create({
      actorId: userId,
      action: 'DELETED',
      entityType: 'TASK',
      entityId: id,
    });

    return deletedTask;
  }

  private async validateProjectMember(projectId: string, userId: string) {
    const membership = await this.prisma.projectMember.findFirst({
      where: { projectId, userId },
    });

    if (!membership) {
      throw new BadRequestException(
        'Assigned user must be a member of this project',
      );
    }
  }
}
