import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminGuard } from '../users/admin.guard';
import { MeetingsService } from './meetings.service';
import { MeetingsController } from './meetings.controller';

@Module({
  imports: [AuthModule, NotificationsModule],
  providers: [MeetingsService, AdminGuard],
  controllers: [MeetingsController],
})
export class MeetingsModule {}
