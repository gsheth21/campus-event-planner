import { 
  Controller, 
  Get, 
  Post, 
  Body, 
  Param, 
  Query,
  HttpCode,
  HttpStatus,
  Patch
} from '@nestjs/common';
import { 
  NotificationService, 
  SendNotificationRequest, 
  Notification 
} from './notification.service';
import { ObjectId } from 'mongodb';

@Controller()
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  /**
   * POST /notify - Trigger a notification (from other services)
   * @param notificationData Notification data
   * @returns Created notification ID
   */
  @Post('notify')
  @HttpCode(HttpStatus.CREATED)
  async sendNotification(
    @Body() notificationData: SendNotificationRequest
  ): Promise<{ id: ObjectId; message: string }> {
    const id = await this.notificationService.sendNotification(
      notificationData.userId,
      notificationData.message,
      notificationData.type,
      notificationData.eventId
    );

    return {
      id,
      message: 'Notification sent successfully'
    };
  }

  /**
   * GET /notifications - View all notifications (with optional user filter)
   * @param userId Optional user ID filter
   * @returns Array of notifications
   */
  @Get('notifications')
  async getAllNotifications(@Query('userId') userId?: string): Promise<Notification[]> {
    return this.notificationService.getAllNotifications(userId);
  }

  /**
   * GET /notifications/user/:userId - Get notifications for a specific user
   * @param userId User ID
   * @returns Array of user's notifications
   */
  @Get('notifications/user/:userId')
  async getNotificationsByUser(@Param('userId') userId: string): Promise<Notification[]> {
    return this.notificationService.getNotificationsByUser(userId);
  }

  /**
   * GET /notifications/user/:userId/unread-count - Get unread notifications count
   * @param userId User ID
   * @returns Count of unread notifications
   */
  @Get('notifications/user/:userId/unread-count')
  async getUnreadCount(@Param('userId') userId: string): Promise<{ count: number }> {
    const count = await this.notificationService.getUnreadCount(userId);
    return { count };
  }

  /**
   * PATCH /notifications/:id/read - Mark notification as read
   * @param id Notification ID
   * @returns Update result
   */
  @Patch('notifications/:id/read')
  async markAsRead(@Param('id') id: string): Promise<{ success: boolean; message: string }> {
    const success = await this.notificationService.markAsRead(id);
    return {
      success,
      message: success ? 'Notification marked as read' : 'Failed to update notification'
    };
  }

  /**
   * POST /notify/event - Notify users about event changes
   * @param eventNotificationData Event notification data
   * @returns Array of created notification IDs
   */
  @Post('notify/event')
  @HttpCode(HttpStatus.CREATED)
  async notifyUsersAboutEvent(
    @Body() eventNotificationData: {
      eventId: string;
      userIds: string[];
      message: string;
      type: 'event_created' | 'event_updated' | 'event_cancelled' | 'reminder' | 'admin_approved' | 'admin_rejected';
    }
  ): Promise<{ ids: ObjectId[]; message: string }> {
    const ids = await this.notificationService.notifyUsersAboutEvent(
      eventNotificationData.eventId,
      eventNotificationData.userIds,
      eventNotificationData.message,
      eventNotificationData.type
    );

    return {
      ids,
      message: `Notifications sent to ${ids.length} users`
    };
  }

  /**
   * POST /notify/rsvp - Send RSVP confirmation
   * @param rsvpData RSVP notification data
   * @returns Created notification ID
   */
  @Post('notify/rsvp')
  @HttpCode(HttpStatus.CREATED)
  async sendRSVPConfirmation(
    @Body() rsvpData: {
      userId: string;
      eventTitle: string;
      status: string;
      eventId: string;
    }
  ): Promise<{ id: ObjectId; message: string }> {
    const id = await this.notificationService.sendRSVPConfirmation(
      rsvpData.userId,
      rsvpData.eventTitle,
      rsvpData.status,
      rsvpData.eventId
    );

    return {
      id,
      message: 'RSVP confirmation sent successfully'
    };
  }

  /**
   * POST /notify/admin - Send admin decision notification
   * @param adminData Admin notification data
   * @returns Created notification ID
   */
  @Post('notify/admin')
  @HttpCode(HttpStatus.CREATED)
  async sendAdminDecisionNotification(
    @Body() adminData: {
      userId: string;
      eventTitle: string;
      decision: 'approved' | 'rejected';
      eventId: string;
    }
  ): Promise<{ id: ObjectId; message: string }> {
    const id = await this.notificationService.sendAdminDecisionNotification(
      adminData.userId,
      adminData.eventTitle,
      adminData.decision,
      adminData.eventId
    );

    return {
      id,
      message: `Admin ${adminData.decision} notification sent successfully`
    };
  }
}