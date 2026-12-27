import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ActivityLogsModule } from '../activity-logs/activity-logs.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProjectsService } from './projects.service';
import { ProjectsController } from './projects.controller';
import { AdminGuard } from '../users/admin.guard';

@Module({
  imports: [AuthModule, ActivityLogsModule, NotificationsModule],
  providers: [ProjectsService, AdminGuard],
  controllers: [ProjectsController],
})
export class ProjectsModule {}
