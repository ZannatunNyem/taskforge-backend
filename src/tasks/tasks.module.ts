import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';

import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ActivityLogsModule } from '../activity-logs/activity-logs.module';
import { TasksService } from './tasks.service';
import { TasksController } from './tasks.controller';
import { AdminGuard } from '../users/admin.guard';
import { DeadlineRemindersService } from './deadline-reminders.service';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    AuthModule,
    NotificationsModule,
    ActivityLogsModule,
  ],
  providers: [TasksService, AdminGuard, DeadlineRemindersService],
  controllers: [TasksController],
})
export class TasksModule {}
