import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ObjectId } from 'mongodb';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { MongoService } from '@app/mongo/mongo.service';

export interface Event {
  title: string;
  description: string;
  dateTime: Date;
  location: string;
  organizer: string;
  organizerId: string;
  category: string;
  capacity?: number;
  status: 'pending' | 'approved' | 'rejected' | 'active' | 'cancelled' | 'completed';
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateEvent {
  title: string;
  description: string;
  dateTime: Date;
  location: string;
  organizer: string;
  organizerId: string;
  category: string;
  capacity?: number;
}

export interface UpdateEvent {
  title?: string;
  description?: string;
  dateTime?: Date;
  location?: string;
  organizer?: string;
  category?: string;
  capacity?: number;
  status?: 'active' | 'cancelled' | 'completed';
}

export interface UpdateEventStatus {
  status: 'approved' | 'rejected';
  adminId: string;
}

@Injectable()
export class EventService {
  private readonly collectionName = 'events';
  private readonly rsvpServiceUrl = 'http://localhost:3003';
  private readonly notificationServiceUrl = 'http://localhost:3002';

  constructor(
    private readonly mongoService: MongoService,
    private readonly httpService: HttpService
  ) {}

  /**
   * Create a new event
   */
  async createEvent(eventData: CreateEvent): Promise<ObjectId> {
    try {
      const event: Event = {
        ...eventData,
        dateTime: new Date(eventData.dateTime),
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const insertedId = await this.mongoService.insertOne<Event>(
        this.collectionName,
        event
      );

      // Optional: Notify about new event creation
      console.log(`✅ Event created: ${event.title}`);

      return insertedId;
    } catch (error) {
      throw new BadRequestException(`Failed to create event: ${error.message}`);
    }
  }

  /**
   * Update event by ID - with notifications to RSVPed users
   */
  async updateEvent(id: string, updateData: UpdateEvent): Promise<boolean> {
    try {
      if (!ObjectId.isValid(id)) {
        throw new BadRequestException('Invalid event ID format');
      }

      const existingEvent = await this.getEventById(id);

      const updateDoc = {
        ...updateData,
        updatedAt: new Date()
      };

      if (updateData.dateTime) {
        updateDoc.dateTime = new Date(updateData.dateTime);
      }

      const updated = await this.mongoService.updateOne<Event>(
        this.collectionName,
        { _id: new ObjectId(id) },
        { $set: updateDoc }
      );

      if (updated) {
        // Get RSVPs for this event
        try {
          console.log(`🔍 Fetching RSVPs for event ${id}...`); // ADD debug log
          
          const rsvpResponse = await firstValueFrom(
            this.httpService.get(`${this.rsvpServiceUrl}/events/${id}/rsvps`)
          );
          
          console.log('🔍 RSVP Response:', rsvpResponse.data); // ADD debug log
          
          const rsvps = rsvpResponse.data;
          
          // ADD validation
          if (!Array.isArray(rsvps)) {
            console.warn('⚠️ RSVPs response is not an array:', rsvps);
            return updated;
          }
          
          const userIds = rsvps.map((rsvp: any) => rsvp.userId).filter(id => id); // ADD filter

          console.log('🔍 Extracted userIds:', userIds); // ADD debug log

          // Notify all RSVPed users about the update
          if (userIds.length > 0) {
            await firstValueFrom(
              this.httpService.post(`${this.notificationServiceUrl}/notify/event`, {
                eventId: id,
                userIds: userIds,
                message: `Event "${existingEvent.title}" has been updated!`,
                type: 'event_updated'
              })
            );
            console.log(`📧 Notified ${userIds.length} users about event update`);
          } else {
            console.log('📧 No users to notify about event update');
          }
        } catch (error) {
          console.error('Failed to notify users about event update:');
          console.error('Error details:', error.response?.data || error.message);
          console.error('Full error:', error);
        }
      }

      return updated;
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(`Failed to update event: ${error.message}`);
    }
  }

  /**
   * Delete event by ID - with notifications
   */
  async deleteEvent(id: string): Promise<boolean> {
    try {
      if (!ObjectId.isValid(id)) {
        throw new BadRequestException('Invalid event ID format');
      }

      const existingEvent = await this.getEventById(id);

      // Get RSVPs before deleting
      try {
        console.log(`🔍 Fetching RSVPs for event ${id} before deletion...`); // ADD debug log
        
        const rsvpResponse = await firstValueFrom(
          this.httpService.get(`${this.rsvpServiceUrl}/events/${id}/rsvps`)
        );
        
        console.log('🔍 RSVP Response for deletion:', rsvpResponse.data); // ADD debug log
        
        const rsvps = rsvpResponse.data;
        
        // ADD validation
        if (!Array.isArray(rsvps)) {
          console.warn('⚠️ RSVPs response is not an array:', rsvps);
        } else {
          const userIds = rsvps.map((rsvp: any) => rsvp.userId).filter(id => id); // ADD filter
          
          console.log('🔍 Extracted userIds for cancellation:', userIds); // ADD debug log

          // Notify all RSVPed users about cancellation
          if (userIds.length > 0) {
            await firstValueFrom(
              this.httpService.post(`${this.notificationServiceUrl}/notify/event`, {
                eventId: id,
                userIds: userIds,
                message: `Event "${existingEvent.title}" has been cancelled!`,
                type: 'event_cancelled'
              })
            );
            console.log(`📧 Notified ${userIds.length} users about event cancellation`);
          } else {
            console.log('📧 No users to notify about event cancellation');
          }
        }
      } catch (error) {
        console.error('Failed to notify users about event cancellation:');
        console.error('Error details:', error.response?.data || error.message);
        console.error('Full error:', error);
      }

      // Delete the event
      const deleted = await this.mongoService.deleteOne<Event>(
        this.collectionName,
        { _id: new ObjectId(id) }
      );

      console.log(`🗑️ Event "${existingEvent.title}" deleted: ${deleted}`);
      return deleted;
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(`Failed to delete event: ${error.message}`);
    }
  }

  // ...existing methods (getAllEvents, getEventById) remain the same...
  async getAllEvents(): Promise<Event[]> {
    try {
      return await this.mongoService.findAll<Event>(this.collectionName);
    } catch (error) {
      throw new BadRequestException(`Failed to retrieve events: ${error.message}`);
    }
  }

  async getEventById(id: string): Promise<Event> {
    try {
      if (!ObjectId.isValid(id)) {
        throw new BadRequestException('Invalid event ID format');
      }

      const event = await this.mongoService.findOne<Event>(
        this.collectionName,
        { _id: new ObjectId(id) }
      );

      if (!event) {
        throw new NotFoundException(`Event with ID ${id} not found`);
      }

      return event;
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(`Failed to retrieve event: ${error.message}`);
    }
  }

  /**
   * Update event status (Admin function)
   * @param id Event ID
   * @param status New status (approved/rejected)
   * @param adminId Admin who made the decision
   * @returns True if updated successfully
   */
  async updateEventStatus(id: string, status: 'approved' | 'rejected', adminId: string): Promise<boolean> {
    try {
      if (!ObjectId.isValid(id)) {
        throw new BadRequestException('Invalid event ID format');
      }

      // Check if event exists
      const existingEvent = await this.getEventById(id);

      // Update event status
      const updated = await this.mongoService.updateOne<Event>(
        this.collectionName,
        { _id: new ObjectId(id) },
        { 
          $set: { 
            status: status,
            updatedAt: new Date()
          }
        }
      );

      if (updated) {
        // Log admin action
        console.log(`🔒 Admin ${adminId} ${status} event "${existingEvent.title}" (ID: ${id})`);

        // Notify organizer about admin decision
        try {
          await firstValueFrom(
            this.httpService.post(`${this.notificationServiceUrl}/notify`, {
              userId: existingEvent.organizerId, // Assuming organizer is user ID
              message: `Your event "${existingEvent.title}" has been ${status} by admin.`,
              type: status === 'approved' ? 'event_updated' : 'event_cancelled',
              eventId: id
            })
          );
          console.log(`📧 Organizer notified about ${status} decision`);
        } catch (error) {
          console.log(error)
          console.error('Failed to notify organizer about admin decision:', error.message);
        }

        // If approved, notify interested users (optional)
        if (status === 'approved') {
          try {
            const rsvpResponse = await firstValueFrom(
              this.httpService.get(`${this.rsvpServiceUrl}/events/${id}/rsvps`)
            );
            
            const rsvps = rsvpResponse.data;
            const userIds = rsvps.map((rsvp: any) => rsvp.userId);

            if (userIds.length > 0) {
              await firstValueFrom(
                this.httpService.post(`${this.notificationServiceUrl}/notify/event`, {
                  eventId: id,
                  userIds: userIds,
                  message: `Great news! Event "${existingEvent.title}" has been approved and is now live!`,
                  type: 'event_updated'
                })
              );
              console.log(`📧 Notified ${userIds.length} interested users about event approval`);
            }
          } catch (error) {
            console.error('Failed to notify users about event approval:', error.message);
          }
        }
      }

      return updated;
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(`Failed to update event status: ${error.message}`);
    }
  }

  /**
   * Get events by status (for admin dashboard)
   * @param status Event status to filter by
   * @returns Array of events with the specified status
   */
  async getEventsByStatus(status: 'pending' | 'approved' | 'rejected' | 'active' | 'cancelled' | 'completed'): Promise<Event[]> {
    try {
      return await this.mongoService.findAll<Event>(this.collectionName, { status });
    } catch (error) {
      throw new BadRequestException(`Failed to retrieve events by status: ${error.message}`);
    }
  }

  /**
   * Helper method to validate admin access
   */
  async validateAdmin(adminId: string): Promise<void> {
    try {
      // Call user service to check if user is admin
      const userResponse = await firstValueFrom(
        this.httpService.get(`http://localhost:3003/users/${adminId}`)
      );
      
      if (userResponse.data.role !== 'admin') {
        throw new BadRequestException('Access denied. Admin privileges required.');
      }
    } catch (error) {
      throw new BadRequestException('Invalid admin credentials or access denied.');
    }
  }

  /**
   * Helper method to validate organizer access to their event
   */
  async validateOrganizerAccess(eventId: string, userId: string): Promise<void> {
    const event = await this.getEventById(eventId);
    
    if (event.organizer !== userId) {
      // Check if user is admin (admins can edit any event)
      try {
        await this.validateAdmin(userId);
      } catch (error) {
        throw new BadRequestException('Access denied. You can only edit your own events.');
      }
    }
  }
}