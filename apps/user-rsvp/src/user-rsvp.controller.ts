import { Controller, Get } from '@nestjs/common';
import { UserRsvpService } from './user-rsvp.service';

@Controller()
export class UserRsvpController {
  constructor(private readonly userRsvpService: UserRsvpService) {}

  @Get()
  getHello(): string {
    return this.userRsvpService.getHello();
  }
}
