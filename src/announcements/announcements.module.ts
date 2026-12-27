import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AnnouncementsService } from './announcements.service';
import { AnnouncementsController } from './announcements.controller';
import { AnnouncementsSchedulerService } from './announcements-scheduler.service';

@Module({
  imports: [AuthModule, NotificationsModule],
  providers: [AnnouncementsService, AnnouncementsSchedulerService],
  controllers: [AnnouncementsController],
})
export class AnnouncementsModule {}
