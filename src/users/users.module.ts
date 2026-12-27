import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { AdminGuard } from './admin.guard';

@Module({
  imports: [AuthModule],
  providers: [UsersService, AdminGuard],
  controllers: [UsersController],
})
export class UsersModule {}
