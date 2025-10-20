import { Test, TestingModule } from '@nestjs/testing';
import { UserRsvpController } from './user-rsvp.controller';
import { UserRsvpService } from './user-rsvp.service';

describe('UserRsvpController', () => {
  let userRsvpController: UserRsvpController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [UserRsvpController],
      providers: [UserRsvpService],
    }).compile();

    userRsvpController = app.get<UserRsvpController>(UserRsvpController);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(userRsvpController.getHello()).toBe('Hello World!');
    });
  });
});
