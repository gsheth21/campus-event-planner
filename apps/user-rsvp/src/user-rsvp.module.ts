import { Module } from '@nestjs/common';
import { UserRsvpController } from './user-rsvp.controller';
import { UserRsvpService } from './user-rsvp.service';
import { UserService } from './user.service';
import { RSVPService } from './rsvp.service';
import { UserController } from './user.controller';
import { RSVPController } from './rsvp.controller';
import { MongoModule } from '@app/mongo/mongo.module';
import { HttpModule } from '@nestjs/axios';

@Module({
  imports: [MongoModule, HttpModule],
  controllers: [UserRsvpController, UserController, RSVPController],
  providers: [UserRsvpService, UserService, RSVPService],
})
export class UserRsvpModule {}
