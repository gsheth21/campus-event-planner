import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ObjectId } from 'mongodb';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { MongoService } from '@app/mongo/mongo.service';
import { UserService } from './user.service'; // Direct import

export interface RSVP {
  eventId: string;
  userId: string;
  status: 'attending' | 'not_attending' | 'maybe';
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class RSVPService {
  private readonly collectionName = 'rsvps';
  private readonly eventServiceUrl = 'http://localhost:3001';
  private readonly notificationServiceUrl = 'http://localhost:3002';

  constructor(
    private readonly mongoService: MongoService,
    private readonly httpService: HttpService,
    private readonly userService: UserService // Direct dependency injection
  ) {}

  /**
   * Create RSVP for an event - with notifications
   */
  async createRSVP(eventId: string, userId: string, status: 'attending' | 'not_attending' | 'maybe'): Promise<ObjectId> {
    try {
      if (!ObjectId.isValid(eventId) || !ObjectId.isValid(userId)) {
        throw new BadRequestException('Invalid event ID or user ID format');
      }

      // Get user info directly (no HTTP call needed)
      let userName = 'User';
      let eventTitle = 'Event';
      let eventStatus = 'pending';
      
      try {
        const user = await this.userService.getUser(userId); // Direct service call
        userName = user.name;
      } catch (error) {
        console.warn('Could not fetch user info:', error.message);
      }

      // Get event info via HTTP (different microservice)
      try {
        const eventResponse = await firstValueFrom(
          this.httpService.get(`${this.eventServiceUrl}/events/${eventId}`)
        );
        eventTitle = eventResponse.data.title;
        eventStatus = eventResponse.data.status;
      } catch (error) {
        console.warn('Could not fetch event info:', error.message);
      }

      // Prevent RSVP to non-approved events
      if (eventStatus !== 'approved' && eventStatus !== 'active') {
        throw new BadRequestException(`Cannot RSVP to event with status: ${eventStatus}. Event must be approved first.`);
      }

      // Check if RSVP already exists
      const existingRSVP = await this.mongoService.findOne<RSVP>(
        this.collectionName,
        { eventId, userId }
      );

      if (existingRSVP) {
        // Update existing RSVP
        const updated = await this.mongoService.updateOne<RSVP>(
          this.collectionName,
          { eventId, userId },
          { $set: { status, updatedAt: new Date() } }
        );
        
        if (updated) {
          // Send notification about RSVP update via HTTP (different microservice)
          try {
            await firstValueFrom(
              this.httpService.post(`${this.notificationServiceUrl}/notify/rsvp`, {
                userId: userId,
                eventTitle: eventTitle,
                status: status,
                eventId: eventId
              })
            );
            console.log(`📧 RSVP update notification sent to ${userName}`);
          } catch (error) {
            console.error('Failed to send RSVP notification:', error.message);
          }
        }

        return new ObjectId(existingRSVP._id);
      }

      // Create new RSVP
      const rsvp: RSVP = {
        eventId,
        userId,
        status,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const insertedId = await this.mongoService.insertOne<RSVP>(
        this.collectionName,
        rsvp
      );

      // Send RSVP confirmation notification via HTTP (different microservice)
      try {
        await firstValueFrom(
          this.httpService.post(`${this.notificationServiceUrl}/notify/rsvp`, {
            userId: userId,
            eventTitle: eventTitle,
            status: status,
            eventId: eventId
          })
        );
        console.log(`📧 RSVP confirmation sent to ${userName} for ${eventTitle}`);
      } catch (error) {
        console.error('Failed to send RSVP notification:', error.message);
      }

      return insertedId;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(`Failed to create RSVP: ${error.message}`);
    }
  }

  /**
   * Get RSVPs for an event
   */
  async getRSVPsByEvent(eventId: string): Promise<RSVP[]> {
    try {
      if (!ObjectId.isValid(eventId)) {
        throw new BadRequestException('Invalid event ID format');
      }

      return await this.mongoService.findAll<RSVP>(
        this.collectionName,
        { eventId }
      );
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(`Failed to retrieve RSVPs: ${error.message}`);
    }
  }

  /**
   * Get RSVPs for a user
   */
  async getRSVPsByUser(userId: string): Promise<RSVP[]> {
    try {
      if (!ObjectId.isValid(userId)) {
        throw new BadRequestException('Invalid user ID format');
      }

      return await this.mongoService.findAll<RSVP>(
        this.collectionName,
        { userId }
      );
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(`Failed to retrieve user RSVPs: ${error.message}`);
    }
  }

  /**
   * Helper method to validate student/organizer access (not admin-only)
   */
  async validateUserAccess(userId: string): Promise<void> {
    try {
      const user = await this.userService.getUser(userId);
      if (!user) {
        throw new BadRequestException('Invalid user credentials.');
      }
      // Students and organizers can RSVP, but not admins in this simple model
    } catch (error) {
      throw new BadRequestException('Access denied. Invalid user.');
    }
  }
}