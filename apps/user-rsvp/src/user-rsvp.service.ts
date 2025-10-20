import { Injectable } from '@nestjs/common';

@Injectable()
export class UserRsvpService {
  getHello(): string {
    return 'Hello World!';
  }
}
