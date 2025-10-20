import { Module } from '@nestjs/common';
import { NotificationController } from './notification.controller';
import { NotificationService } from './notification.service';
import { MongoModule } from '@app/mongo/mongo.module';
import { HttpModule } from '@nestjs/axios';

@Module({
  imports: [MongoModule, HttpModule],
  controllers: [NotificationController],
  providers: [NotificationService],
})
export class NotificationModule {}
