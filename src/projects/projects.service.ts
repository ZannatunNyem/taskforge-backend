import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class ProjectsService {
  constructor(
    private prisma: PrismaService,
    private activityLogs: ActivityLogsService,
    private notifications: NotificationsService,
  ) {}

  async findAll(userId: string, role: string) {
    return this.prisma.project.findMany({
      where:
        role === 'ADMIN'
          ? {}
          : {
              members: {
                some: { userId },
              },
            },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true },
        },
        members: {
          include: {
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
        _count: {
          select: { tasks: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, userId: string, role: string) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true },
        },
        members: {
          include: {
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
        tasks: true,
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    if (
      role !== 'ADMIN' &&
      !project.members.some((member) => member.userId === userId)
    ) {
      throw new ForbiddenException('You are not a member of this project');
    }

    return project;
  }

  async create(
    data: {
      name: string;
      description?: string;
      status?: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED';
      startDate?: string;
      dueDate?: string;
    },
    userId: string,
  ) {
    const existing = await this.prisma.project.findFirst({
      where: { name: data.name },
    });

    if (existing) {
      throw new ConflictException('Project name already exists');
    }

    const project = await this.prisma.$transaction(async (tx) => {
      const created = await tx.project.create({
        data: {
          name: data.name,
          description: data.description,
          status: data.status ?? 'PLANNING',
          startDate: data.startDate ? new Date(data.startDate) : undefined,
          dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
          createdById: userId,
        },
      });

      await tx.projectMember.create({
        data: {
          projectId: created.id,
          userId,
          addedById: userId,
        },
      });

      return created;
    });

    await this.activityLogs.create({
      actorId: userId,
      action: 'CREATED',
      entityType: 'PROJECT',
      entityId: project.id,
    });

    return project;
  }

  async update(
    id: string,
    data: {
      name?: string;
      description?: string;
      status?: 'PLANNING' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED';
      startDate?: string;
      dueDate?: string;
    },
    userId: string,
  ) {
    const existingProject = await this.prisma.project.findUnique({
      where: { id },
    });

    if (!existingProject) {
      throw new NotFoundException('Project not found');
    }

    if (data.name) {
      const existing = await this.prisma.project.findFirst({
        where: {
          name: data.name,
          NOT: { id },
        },
      });

      if (existing) {
        throw new ConflictException('Project name already exists');
      }
    }

    const project = await this.prisma.project.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        status: data.status,
        startDate: data.startDate ? new Date(data.startDate) : undefined,
        dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
      },
    });

    await this.activityLogs.create({
      actorId: userId,
      action: 'UPDATED',
      entityType: 'PROJECT',
      entityId: id,
    });

    return project;
  }

  async delete(id: string, userId: string) {
    const existingProject = await this.prisma.project.findUnique({
      where: { id },
    });

    if (!existingProject) {
      throw new NotFoundException('Project not found');
    }

    const project = await this.prisma.project.delete({
      where: { id },
    });

    await this.activityLogs.create({
      actorId: userId,
      action: 'DELETED',
      entityType: 'PROJECT',
      entityId: id,
    });

    return project;
  }

  async addMember(projectId: string, userId: string, addedById: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (!user.isActive) {
      throw new ConflictException('Cannot add an inactive user');
    }

    const existing = await this.prisma.projectMember.findFirst({
      where: { projectId, userId },
    });

    if (existing) {
      throw new ConflictException('User is already a project member');
    }

    const membership = await this.prisma.projectMember.create({
      data: {
        projectId,
        userId,
        addedById,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
    });

    if (userId !== addedById) {
      await this.notifications.createForUsers([userId], {
        title: 'Added to a project',
        message: `You have been added to the project "${project.name}".`,
        type: 'PROJECT_ADDED',
        entityType: 'PROJECT',
        entityId: projectId,
      });
    }

    return membership;
  }

  async removeMember(projectId: string, userId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const membership = await this.prisma.projectMember.findFirst({
      where: { projectId, userId },
    });

    if (!membership) {
      throw new NotFoundException('Project member not found');
    }

    return this.prisma.projectMember.delete({
      where: { id: membership.id },
    });
  }
}
