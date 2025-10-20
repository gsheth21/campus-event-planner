import { Module } from '@nestjs/common';
import { EventController } from './event.controller';
import { EventService } from './event.service';
import { MongoModule } from '@app/mongo/mongo.module';
import { HttpModule } from '@nestjs/axios';

@Module({
  imports: [MongoModule, HttpModule],
  controllers: [EventController],
  providers: [EventService],
})
export class EventModule {}
