import { 
  Controller, 
  Get, 
  Post, 
  Put, 
  Delete,
  Patch,
  Body, 
  Param, 
  Query,
  HttpCode,
  HttpStatus
} from '@nestjs/common';
import { EventService, CreateEvent, UpdateEvent, Event } from './event.service';
import { ObjectId } from 'mongodb';

@Controller('events')
export class EventController {
  constructor(private readonly eventService: EventService) {}

  /**
   * GET /events - Get all events
   * @param category Optional category filter
   * @param organizer Optional organizer filter  
   * @param status Optional status filter
   * @returns Array of events
   */
  @Get()
  async getAllEvents(): Promise<Event[]> {

    return this.eventService.getAllEvents();
  }

  /**
   * POST /events - Create a new event
   * @param eventData Event data to create
   * @returns Created event ID
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createEvent(@Body() eventData: CreateEvent): Promise<{ id: ObjectId; message: string }> {
    const id = await this.eventService.createEvent(eventData);
    return {
      id,
      message: 'Event created successfully'
    };
  }

  /**
   * GET /events/:id - Get event by ID
   * @param id Event ID
   * @returns Event details
   */
  @Get(':id')
  async getEventById(@Param('id') id: string): Promise<Event> {
    return this.eventService.getEventById(id);
  }

  /**
   * PUT /events/:id - Update an event
   * @param id Event ID
   * @param updateData Event data to update
   * @returns Update result
   */
  @Put(':id')
  async updateEvent(
    @Param('id') id: string, 
    @Body() updateData: UpdateEvent & { userId: string }
  ): Promise<{ success: boolean; message: string }> {
    await this.eventService.validateOrganizerAccess(id, updateData.userId);

    const success = await this.eventService.updateEvent(id, updateData);
    return {
      success,
      message: success ? 'Event updated successfully' : 'Failed to update event'
    };
  }

  /**
   * DELETE /events/:id - Delete an event
   * @param id Event ID
   * @returns Delete result
   */
  @Delete(':id')
  async deleteEvent(
    @Param('id') id: string,
    @Body() deleteData: { userId: string }
  ): Promise<{ success: boolean; message: string }> {
    await this.eventService.validateOrganizerAccess(id, deleteData.userId);

    const success = await this.eventService.deleteEvent(id);
    return {
      success,
      message: success ? 'Event deleted successfully' : 'Failed to delete event'
    };
  }

  /**
   * PATCH /events/:id/status - Admin approve/reject event
   */
  @Patch(':id/status')
  async updateEventStatus(
    @Param('id') id: string,
    @Body() statusData: { status: 'approved' | 'rejected'; adminId: string }
  ): Promise<{ success: boolean; message: string }> {
    await this.eventService.validateAdmin(statusData.adminId);

    const success = await this.eventService.updateEventStatus(id, statusData.status, statusData.adminId);
    return {
      success,
      message: success 
        ? `Event ${statusData.status} successfully` 
        : `Failed to ${statusData.status.slice(0, -2)} event`
    };
  }

  /**
   * GET /events/status/:status - Get events by status (for admin dashboard)
   */
  @Get('status/:status')
  async getEventsByStatus(
    @Param('status') status: 'pending' | 'approved' | 'rejected' | 'active' | 'cancelled' | 'completed'
  ): Promise<Event[]> {
    return this.eventService.getEventsByStatus(status);
  }

  /**
   * GET /events/pending - Get all pending events (shortcut for admin)
   */
  @Get('pending')
  async getPendingEvents(): Promise<Event[]> {
    console.log("request reached controller");
    return this.eventService.getEventsByStatus('pending');
  }
}