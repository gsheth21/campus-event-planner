import { Controller, Get, Post, Body, Param, HttpCode, HttpStatus } from '@nestjs/common';
import { RSVPService, RSVP } from './rsvp.service';
import { ObjectId } from 'mongodb';

@Controller()
export class RSVPController {
  constructor(private readonly rsvpService: RSVPService) {}

  /**
   * POST /events/:id/rsvp - RSVP for an event
   */
  @Post('events/:id/rsvp')
  @HttpCode(HttpStatus.CREATED)
  async createRSVP(
    @Param('id') eventId: string,
    @Body() rsvpData: { userId: string; status: 'attending' | 'not_attending' | 'maybe' }
  ): Promise<{ id: ObjectId; message: string }> {
    await this.rsvpService.validateUserAccess(rsvpData.userId);

    const id = await this.rsvpService.createRSVP(eventId, rsvpData.userId, rsvpData.status);
    return {
      id,
      message: 'RSVP created successfully'
    };
  }

  /**
   * GET /events/:id/rsvps - Get RSVPs for an event
   */
  @Get('events/:id/rsvps')
  async getRSVPsByEvent(@Param('id') eventId: string): Promise<RSVP[]> {
    return this.rsvpService.getRSVPsByEvent(eventId);
  }

  /**
   * GET /users/:userId/rsvps - Get RSVPs for a user
   */
  @Get('users/:userId/rsvps')
  async getRSVPsByUser(@Param('userId') userId: string): Promise<RSVP[]> {
    return this.rsvpService.getRSVPsByUser(userId);
  }
}