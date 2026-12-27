import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import { diskStorage } from 'multer';
import { mkdirSync } from 'fs';
import { extname, join } from 'path';
import { tmpdir } from 'os';
import { randomUUID } from 'crypto';

import { AttachmentsService } from './attachments.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { DemoReadOnlyGuard } from '../auth/guards/demo-read-only/demo-read-only.guard';

// Vercel allows temporary file storage inside /tmp
const uploadDirectory = join(tmpdir(), 'taskforge', 'uploads', 'tasks');

mkdirSync(uploadDirectory, { recursive: true });

type AuthenticatedRequest = Request & {
  user: {
    id: string;
    role: string;
  };
};

@Controller('attachments')
@UseGuards(JwtAuthGuard, DemoReadOnlyGuard)
export class AttachmentsController {
  constructor(private attachmentsService: AttachmentsService) {}

  @Get('task/:taskId')
  findByTask(
    @Param('taskId') taskId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.attachmentsService.findByTask(
      taskId,
      req.user.id,
      req.user.role,
    );
  }

  @Get(':id/download')
  async download(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ) {
    const file = await this.attachmentsService.getDownloadDetails(
      id,
      req.user.id,
      req.user.role,
    );

    return res.download(file.filePath, file.fileName);
  }

  @Post('task/:taskId')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: uploadDirectory,
        filename: (_req, file, callback) => {
          callback(null, `${randomUUID()}${extname(file.originalname)}`);
        },
      }),
      limits: {
        fileSize: 10 * 1024 * 1024,
      },
    }),
  )
  upload(
    @Param('taskId') taskId: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: AuthenticatedRequest,
  ) {
    if (!file) {
      throw new BadRequestException('Please upload a file');
    }

    return this.attachmentsService.upload(
      taskId,
      req.user.id,
      req.user.role,
      file,
    );
  }

  @Delete(':id')
  delete(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.attachmentsService.delete(id, req.user.id, req.user.role);
  }
}
