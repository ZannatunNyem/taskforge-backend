import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { unlink } from 'fs/promises';
import { existsSync } from 'fs';
import { join, basename } from 'path';

@Injectable()
export class AttachmentsService {
  constructor(private prisma: PrismaService) {}

  private async checkTaskAccess(taskId: string, userId: string, role: string) {
    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      select: { id: true, projectId: true },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    if (role === 'ADMIN') {
      return task;
    }

    const membership = await this.prisma.projectMember.findFirst({
      where: {
        projectId: task.projectId,
        userId,
      },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this project');
    }

    return task;
  }

  async findByTask(taskId: string, userId: string, role: string) {
    await this.checkTaskAccess(taskId, userId, role);

    const attachments = await this.prisma.taskAttachment.findMany({
      where: { taskId },
      include: {
        uploadedBy: {
          select: {
            id: true,
            name: true,
            profileImage: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Return the protected download endpoint, not the disk URL.
    return attachments.map((attachment) => ({
      ...attachment,
      fileUrl: `/attachments/${attachment.id}/download`,
    }));
  }

  async upload(
    taskId: string,
    userId: string,
    role: string,
    file: Express.Multer.File,
  ) {
    try {
      await this.checkTaskAccess(taskId, userId, role);

      const attachment = await this.prisma.taskAttachment.create({
        data: {
          taskId,
          uploadedById: userId,
          fileName: file.originalname,
          fileUrl: `/uploads/tasks/${file.filename}`,
          fileSize: file.size,
          mimeType: file.mimetype,
        },
        include: {
          uploadedBy: {
            select: {
              id: true,
              name: true,
              profileImage: true,
            },
          },
        },
      });

      return {
        ...attachment,
        fileUrl: `/attachments/${attachment.id}/download`,
      };
    } catch (error) {
      await unlink(file.path).catch(() => undefined);
      throw error;
    }
  }

  async getDownloadDetails(attachmentId: string, userId: string, role: string) {
    const attachment = await this.prisma.taskAttachment.findUnique({
      where: { id: attachmentId },
    });

    if (!attachment) {
      throw new NotFoundException('Attachment not found');
    }

    await this.checkTaskAccess(attachment.taskId, userId, role);

    const filename = basename(attachment.fileUrl);
    const filePath = join(process.cwd(), 'uploads', 'tasks', filename);

    if (!existsSync(filePath)) {
      throw new NotFoundException('Attachment file not found');
    }

    return {
      filePath,
      fileName: attachment.fileName,
    };
  }

  async delete(attachmentId: string, userId: string, role: string) {
    const attachment = await this.prisma.taskAttachment.findUnique({
      where: { id: attachmentId },
    });

    if (!attachment) {
      throw new NotFoundException('Attachment not found');
    }

    await this.checkTaskAccess(attachment.taskId, userId, role);

    if (attachment.uploadedById !== userId && role !== 'ADMIN') {
      throw new ForbiddenException('You can only delete your own attachments');
    }

    await this.prisma.taskAttachment.delete({
      where: { id: attachmentId },
    });

    const filename = basename(attachment.fileUrl);

    await unlink(join(process.cwd(), 'uploads', 'tasks', filename)).catch(
      () => undefined,
    );

    return {
      message: 'Attachment deleted successfully',
    };
  }
}
