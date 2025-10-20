import { Injectable, BadRequestException } from '@nestjs/common';
import { MongoService } from '@app/mongo/mongo.service';
import { ObjectId } from 'mongodb';

export interface Notification {
  userId: string;
  message: string;
  type: 'event_created' | 'event_updated' | 'event_cancelled' | 'rsvp_confirmation' | 'reminder' | 'admin_approved' | 'admin_rejected';
  eventId?: string;
  isRead: boolean;
  createdAt: Date;
}

export interface CreateNotification {
  userId: string;
  message: string;
  type: 'event_created' | 'event_updated' | 'event_cancelled' | 'rsvp_confirmation' | 'reminder' | 'admin_approved' | 'admin_rejected';
  eventId?: string;
}

export interface SendNotificationRequest {
  userId: string;
  message: string;
  type?: 'event_created' | 'event_updated' | 'event_cancelled' | 'rsvp_confirmation' | 'reminder' | 'admin_approved' | 'admin_rejected';
  eventId?: string;
}

@Injectable()
export class NotificationService {
  private readonly collectionName = 'notifications';

  constructor(private readonly mongoService: MongoService) {}

  /**
   * Send a notification to a user
   * @param userId User ID to send notification to
   * @param message Notification message
   * @param type Type of notification (optional)
   * @param eventId Related event ID (optional)
   * @returns Created notification ID
   */
  async sendNotification(
    userId: string, 
    message: string, 
    type: 'event_created' | 'event_updated' | 'event_cancelled' | 'rsvp_confirmation' | 'reminder' | 'admin_approved' | 'admin_rejected' = 'reminder',
  eventId?: string
  ): Promise<ObjectId> {
    try {
      if (!ObjectId.isValid(userId)) {
        throw new BadRequestException('Invalid user ID format');
      }

      if (eventId && !ObjectId.isValid(eventId)) {
        throw new BadRequestException('Invalid event ID format');
      }

      const notification: Notification = {
        userId,
        message,
        type,
        eventId,
        isRead: false,
        createdAt: new Date()
      };

      // Log notification to console (for development/debugging)
      console.log(`📧 Notification sent to user ${userId}: ${message}`);
      console.log(`📧 Type: ${type}, Event: ${eventId || 'N/A'}, Time: ${new Date().toISOString()}`);

      // Store notification in database
      const insertedId = await this.mongoService.insertOne<Notification>(
        this.collectionName,
        notification
      );

      return insertedId;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(`Failed to send notification: ${error.message}`);
    }
  }

  /**
   * Get all notifications (optionally filtered by user)
   * @param userId Optional user ID to filter notifications
   * @returns Array of notifications
   */
  async getAllNotifications(userId?: string): Promise<Notification[]> {
    try {
      const filter: any = {};
      
      if (userId) {
        if (!ObjectId.isValid(userId)) {
          throw new BadRequestException('Invalid user ID format');
        }
        filter.userId = userId;
      }

      const notifications = await this.mongoService.findAll<Notification>(
        this.collectionName,
        filter
      );

      // Sort by most recent first
      return notifications.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(`Failed to retrieve notifications: ${error.message}`);
    }
  }

  /**
   * Get notifications for a specific user
   * @param userId User ID
   * @returns Array of user's notifications
   */
  async getNotificationsByUser(userId: string): Promise<Notification[]> {
    return this.getAllNotifications(userId);
  }

  /**
   * Mark notification as read
   * @param notificationId Notification ID
   * @returns True if updated successfully
   */
  async markAsRead(notificationId: string): Promise<boolean> {
    try {
      if (!ObjectId.isValid(notificationId)) {
        throw new BadRequestException('Invalid notification ID format');
      }

      const updated = await this.mongoService.updateOne<Notification>(
        this.collectionName,
        { _id: new ObjectId(notificationId) },
        { $set: { isRead: true } }
      );

      return updated;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(`Failed to mark notification as read: ${error.message}`);
    }
  }

  /**
   * Send event-related notification
   * @param eventId Event ID
   * @param userIds Array of user IDs to notify
   * @param message Notification message
   * @param type Notification type
   * @returns Array of created notification IDs
   */
  async notifyUsersAboutEvent(
    eventId: string,
    userIds: string[],
    message: string,
    type: 'event_created' | 'event_updated' | 'event_cancelled' | 'reminder' | 'admin_approved' | 'admin_rejected'
  ): Promise<ObjectId[]> {
    const notificationIds: ObjectId[] = [];

    for (const userId of userIds) {
      try {
        const id = await this.sendNotification(userId, message, type, eventId);
        notificationIds.push(id);
      } catch (error) {
        console.error(`Failed to send notification to user ${userId}:`, error.message);
      }
    }

    return notificationIds;
  }

  /**
   * Send RSVP confirmation notification
   * @param userId User ID
   * @param eventTitle Event title
   * @param status RSVP status
   * @param eventId Event ID
   * @returns Created notification ID
   */
  async sendRSVPConfirmation(
    userId: string, 
    eventTitle: string, 
    status: string,
    eventId: string
  ): Promise<ObjectId> {
    const message = `Your RSVP for "${eventTitle}" has been confirmed as ${status}.`;
    return this.sendNotification(userId, message, 'rsvp_confirmation', eventId);
  }

  /**
   * Get unread notifications count for a user
   * @param userId User ID
   * @returns Count of unread notifications
   */
  async getUnreadCount(userId: string): Promise<number> {
    try {
      if (!ObjectId.isValid(userId)) {
        throw new BadRequestException('Invalid user ID format');
      }

      const unreadNotifications = await this.mongoService.findAll<Notification>(
        this.collectionName,
        { userId, isRead: false }
      );

      return unreadNotifications.length;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(`Failed to get unread count: ${error.message}`);
    }
  }

  /**
   * Send admin decision notification
   * @param userId User ID (organizer)
   * @param eventTitle Event title
   * @param decision Admin decision
   * @param eventId Event ID
   * @returns Created notification ID
   */
  async sendAdminDecisionNotification(
    userId: string, 
    eventTitle: string, 
    decision: 'approved' | 'rejected',
    eventId: string
  ): Promise<ObjectId> {
    const message = decision === 'approved' 
      ? `Great news! Your event "${eventTitle}" has been approved and is now live!`
      : `Your event "${eventTitle}" has been rejected. Please review our guidelines and try again.`;
      
    const type = decision === 'approved' ? 'admin_approved' : 'admin_rejected';
    
    return this.sendNotification(userId, message, type, eventId);
  }
}