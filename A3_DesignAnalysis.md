# A3: DESIGN ANALYSIS AND IMPROVEMENT

## Campus Event Planner Application

---

## RED FLAG #1: HARDCODED SERVICE URLs (Tight Coupling)

### Design Issue
**Problem Code Location:** `apps/event/src/event.service.ts` (lines 48-49)

```typescript
private readonly rsvpServiceUrl = 'http://localhost:3003';
private readonly notificationServiceUrl = 'http://localhost:3002';
```

### What is the Design Red Flag?

**Issue:** Hardcoded service URLs create **tight coupling** between microservices. This violates the:
- **Dependency Inversion Principle (DIP)** - Services depend on concrete implementations rather than abstractions
- **Single Responsibility Principle (SRP)** - Services manage both business logic and infrastructure concerns
- **Open/Closed Principle (OCP)** - The code must be modified to change endpoints (not open for extension, not closed for modification)

### Problems Created:
1. **Environment-specific**: URLs change between development, staging, and production
2. **Testing nightmare**: Cannot easily mock other services in tests
3. **Service discovery**: No dynamic scaling or load balancing capability
4. **Configuration management**: Difficult to manage multiple deployments

### Proposed Solution

**Design Principle Applied:** Dependency Inversion Principle (DIP) + Configuration Management

Create a configuration service that abstracts service URLs:

**File:** `libs/config/src/service-config.service.ts` (new file)
```typescript
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ServiceConfigService {
  constructor(private configService: ConfigService) {}

  getRsvpServiceUrl(): string {
    return this.configService.get<string>(
      'services.rsvp.url',
      'http://localhost:3003'
    );
  }

  getNotificationServiceUrl(): string {
    return this.configService.get<string>(
      'services.notification.url',
      'http://localhost:3002'
    );
  }

  getEventServiceUrl(): string {
    return this.configService.get<string>(
      'services.event.url',
      'http://localhost:3001'
    );
  }

  getUserServiceUrl(): string {
    return this.configService.get<string>(
      'services.user.url',
      'http://localhost:3004'
    );
  }
}
```

**Environment Configuration:** `.env`
```
SERVICES_RSVP_URL=http://user-rsvp:3003
SERVICES_NOTIFICATION_URL=http://notification:3002
SERVICES_EVENT_URL=http://event:3001
SERVICES_USER_URL=http://user-rsvp:3004
```

**Updated Code:** `apps/event/src/event.service.ts`
```typescript
@Injectable()
export class EventService {
  private rsvpServiceUrl: string;
  private notificationServiceUrl: string;

  constructor(
    private readonly mongoService: MongoService,
    private readonly httpService: HttpService,
    private readonly serviceConfig: ServiceConfigService
  ) {
    this.rsvpServiceUrl = this.serviceConfig.getRsvpServiceUrl();
    this.notificationServiceUrl = this.serviceConfig.getNotificationServiceUrl();
  }

  // Rest of the code remains the same...
}
```

**Benefits:**
✅ Centralized configuration management
✅ Environment-specific deployments
✅ Easy to test with mock URLs
✅ Follows DIP - depends on abstraction (ServiceConfigService)

---

## RED FLAG #2: MAGIC STRINGS FOR NOTIFICATION TYPES (Unclear Abstractions)

### Design Issue
**Problem Code Location:** `apps/event/src/event.service.ts` (multiple locations)

```typescript
type: 'event_updated'
type: 'event_cancelled'
type: 'event_updated'
// ... repeated throughout code
```

### What is the Design Red Flag?

**Issue:** Magic strings scattered throughout the codebase violate:
- **DRY Principle (Don't Repeat Yourself)** - Same strings repeated in multiple places
- **Single Source of Truth** - No centralized definition of allowed notification types
- **Maintainability** - Typos are silent bugs; refactoring is error-prone

### Problems Created:
1. **Silent bugs**: Typo in string → no compile-time error, fails at runtime
2. **Inconsistency**: Different parts of code might use slightly different strings
3. **Poor IDE support**: Cannot use autocomplete or find references
4. **Difficult refactoring**: Changing a type requires finding all strings

### Proposed Solution

**Design Principle Applied:** Single Source of Truth + Type Safety

Create an enum for notification types:

**File:** `libs/common/src/types/notification.types.ts` (new file)
```typescript
export enum NotificationType {
  EVENT_CREATED = 'event_created',
  EVENT_UPDATED = 'event_updated',
  EVENT_CANCELLED = 'event_cancelled',
  RSVP_CONFIRMATION = 'rsvp_confirmation',
  REMINDER = 'reminder',
  ADMIN_APPROVED = 'admin_approved',
  ADMIN_REJECTED = 'admin_rejected',
}

export const NOTIFICATION_MESSAGES: Record<NotificationType, string> = {
  [NotificationType.EVENT_CREATED]: 'A new event has been created.',
  [NotificationType.EVENT_UPDATED]: 'An event you are interested in has been updated.',
  [NotificationType.EVENT_CANCELLED]: 'An event you registered for has been cancelled.',
  [NotificationType.RSVP_CONFIRMATION]: 'Your RSVP has been confirmed.',
  [NotificationType.REMINDER]: 'You have an event reminder.',
  [NotificationType.ADMIN_APPROVED]: 'Your event has been approved by the admin.',
  [NotificationType.ADMIN_REJECTED]: 'Your event has been rejected by the admin.',
};
```

**Updated Code:** `apps/event/src/event.service.ts`
```typescript
import { NotificationType } from '@app/common/types/notification.types';

async updateEvent(id: string, updateData: UpdateEvent): Promise<boolean> {
  // ... existing code ...
  
  if (userIds.length > 0) {
    await firstValueFrom(
      this.httpService.post(`${this.notificationServiceUrl}/notify/event`, {
        eventId: id,
        userIds: userIds,
        message: `Event "${existingEvent.title}" has been updated!`,
        type: NotificationType.EVENT_UPDATED  // ✅ Type-safe
      })
    );
  }
}
```

**Benefits:**
✅ Type-safe at compile time
✅ IDE autocomplete support
✅ Single source of truth
✅ Easy refactoring with find-all-references

---

## RED FLAG #3: SCATTERED EXTERNAL SERVICE CALLS (Cross-Cutting Concerns)

### Design Issue
**Problem Code Location:** `apps/event/src/event.service.ts` (updateEvent, deleteEvent, updateEventStatus methods)

```typescript
// Called directly in service
const rsvpResponse = await firstValueFrom(
  this.httpService.get(`${this.rsvpServiceUrl}/events/${id}/rsvps`)
);

await firstValueFrom(
  this.httpService.post(`${this.notificationServiceUrl}/notify/event`, { ... })
);
```

### What is the Design Red Flag?

**Issue:** Business logic is mixed with external service integration, violating:
- **Single Responsibility Principle (SRP)** - EventService handles both event logic AND inter-service communication
- **Separation of Concerns** - Infrastructure concerns mixed with domain logic
- **Testability** - Cannot test business logic without mocking HTTP calls

### Problems Created:
1. **Untestable**: Business logic tests require mocking HTTP calls
2. **Fragile**: Network failures within business methods
3. **Code duplication**: Similar patterns repeated across services
4. **Hard to change**: Modifying communication pattern requires changes in many places

### Proposed Solution

**Design Principle Applied:** Single Responsibility Principle + Adapter Pattern

Create service adapters for inter-service communication:

**File:** `libs/integrations/src/rsvp-service.adapter.ts` (new file)
```typescript
import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { ServiceConfigService } from '@app/config/service-config.service';

export interface RSVPData {
  userId: string;
  eventId: string;
  status: string;
}

@Injectable()
export class RsvpServiceAdapter {
  private logger = new Logger(RsvpServiceAdapter.name);

  constructor(
    private readonly httpService: HttpService,
    private readonly serviceConfig: ServiceConfigService
  ) {}

  async getEventRsvps(eventId: string): Promise<RSVPData[]> {
    try {
      const url = `${this.serviceConfig.getRsvpServiceUrl()}/events/${eventId}/rsvps`;
      const response = await firstValueFrom(this.httpService.get<RSVPData[]>(url));
      
      if (!Array.isArray(response.data)) {
        this.logger.warn(`RSVPs response is not an array: ${eventId}`);
        return [];
      }
      
      return response.data;
    } catch (error) {
      this.logger.error(`Failed to fetch RSVPs for event ${eventId}:`, error.message);
      return [];
    }
  }

  async extractUserIds(rsvps: RSVPData[]): Promise<string[]> {
    return rsvps
      .map(rsvp => rsvp.userId)
      .filter(id => id && id.trim().length > 0);
  }
}
```

**File:** `libs/integrations/src/notification-service.adapter.ts` (new file)
```typescript
import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { ServiceConfigService } from '@app/config/service-config.service';
import { NotificationType } from '@app/common/types/notification.types';

export interface NotificationPayload {
  eventId: string;
  userIds: string[];
  message: string;
  type: NotificationType;
}

@Injectable()
export class NotificationServiceAdapter {
  private logger = new Logger(NotificationServiceAdapter.name);

  constructor(
    private readonly httpService: HttpService,
    private readonly serviceConfig: ServiceConfigService
  ) {}

  async notifyUsers(payload: NotificationPayload): Promise<boolean> {
    try {
      const url = `${this.serviceConfig.getNotificationServiceUrl()}/notify/event`;
      await firstValueFrom(this.httpService.post(url, payload));
      this.logger.log(`Notified ${payload.userIds.length} users about ${payload.type}`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to notify users:`, error.message);
      return false;
    }
  }

  async notifyOrganizer(
    userId: string,
    message: string,
    type: NotificationType,
    eventId: string
  ): Promise<boolean> {
    try {
      const url = `${this.serviceConfig.getNotificationServiceUrl()}/notify`;
      await firstValueFrom(
        this.httpService.post(url, { userId, message, type, eventId })
      );
      return true;
    } catch (error) {
      this.logger.error(`Failed to notify organizer ${userId}:`, error.message);
      return false;
    }
  }
}
```

**Updated EventService:** `apps/event/src/event.service.ts`
```typescript
@Injectable()
export class EventService {
  constructor(
    private readonly mongoService: MongoService,
    private readonly rsvpAdapter: RsvpServiceAdapter,
    private readonly notificationAdapter: NotificationServiceAdapter
  ) {}

  async updateEvent(id: string, updateData: UpdateEvent): Promise<boolean> {
    try {
      const existingEvent = await this.getEventById(id);
      
      const updated = await this.mongoService.updateOne<Event>(
        this.collectionName,
        { _id: new ObjectId(id) },
        { $set: this.prepareUpdateData(updateData) }
      );

      if (updated) {
        // ✅ Clean business logic - communication delegated to adapter
        await this.notifyRsvpedUsersAboutUpdate(id, existingEvent);
      }

      return updated;
    } catch (error) {
      throw new BadRequestException(`Failed to update event: ${error.message}`);
    }
  }

  private async notifyRsvpedUsersAboutUpdate(
    eventId: string,
    event: Event
  ): Promise<void> {
    const rsvps = await this.rsvpAdapter.getEventRsvps(eventId);
    const userIds = await this.rsvpAdapter.extractUserIds(rsvps);

    if (userIds.length > 0) {
      await this.notificationAdapter.notifyUsers({
        eventId,
        userIds,
        message: `Event "${event.title}" has been updated!`,
        type: NotificationType.EVENT_UPDATED
      });
    }
  }

  private prepareUpdateData(updateData: UpdateEvent): any {
    const updateDoc = { ...updateData, updatedAt: new Date() };
    if (updateData.dateTime) {
      updateDoc.dateTime = new Date(updateData.dateTime);
    }
    return updateDoc;
  }
}
```

**Benefits:**
✅ EventService focuses on business logic
✅ Adapters handle infrastructure concerns
✅ Easy to test with mock adapters
✅ Centralized error handling
✅ Follows SRP and Separation of Concerns

---

## RED FLAG #4: INCOMPLETE MICROSERVICE IMPLEMENTATIONS

### Design Issue
**Problem Code Location:** 
- `apps/user-rsvp/src/user-rsvp.service.ts` (entire file)
- `apps/user-rsvp/src/user-rsvp.controller.ts` (entire file)
- `apps/user-rsvp/src/user.service.ts` (not found - incomplete)
- `apps/notification/src/notification.controller.ts` (not found - incomplete)

```typescript
// apps/user-rsvp/src/user-rsvp.service.ts
@Injectable()
export class UserRsvpService {
  getHello(): string {
    return 'Hello World!';
  }
}
```

### What is the Design Red Flag?

**Issue:** Microservices are skeletons with placeholder implementations, violating:
- **Domain-Driven Design (DDD)** - No actual domain logic implemented
- **Cohesion Principle** - Services don't fulfill their bounded context responsibilities
- **Architectural Pattern Violation** - Microservice pattern requires independent, deployable services

### Problems Created:
1. **Non-functional architecture**: Services can't perform their business purpose
2. **Integration failures**: Event service tries to call these services and fails
3. **Incomplete bounded contexts**: RSVP and User contexts not properly defined
4. **Testing gaps**: Cannot properly test inter-service communication

### Proposed Solution

**Design Principle Applied:** Domain-Driven Design (DDD) + Complete Implementation of Bounded Contexts

**File:** `apps/user-rsvp/src/rsvp.service.ts` (new implementation)
```typescript
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { MongoService } from '@app/mongo/mongo.service';
import { ObjectId } from 'mongodb';
import { NotificationType } from '@app/common/types/notification.types';
import { NotificationServiceAdapter } from '@app/integrations/notification-service.adapter';

export interface RSVP {
  eventId: string;
  userId: string;
  userName: string;
  userEmail: string;
  status: 'confirmed' | 'cancelled' | 'maybe';
  registeredAt: Date;
  updatedAt: Date;
}

export interface CreateRsvpRequest {
  eventId: string;
  userId: string;
  userName: string;
  userEmail: string;
}

@Injectable()
export class RsvpService {
  private readonly collectionName = 'rsvps';

  constructor(
    private readonly mongoService: MongoService,
    private readonly notificationAdapter: NotificationServiceAdapter
  ) {}

  /**
   * Create or update an RSVP for an event
   */
  async createOrUpdateRsvp(data: CreateRsvpRequest): Promise<ObjectId> {
    try {
      // Check if RSVP already exists
      const existingRsvp = await this.mongoService.findOne<RSVP>(
        this.collectionName,
        { eventId: data.eventId, userId: data.userId }
      );

      if (existingRsvp) {
        // Update existing RSVP
        await this.mongoService.updateOne<RSVP>(
          this.collectionName,
          { _id: existingRsvp._id },
          {
            $set: {
              status: 'confirmed',
              updatedAt: new Date()
            }
          }
        );
        return existingRsvp._id;
      }

      // Create new RSVP
      const rsvp: RSVP = {
        eventId: data.eventId,
        userId: data.userId,
        userName: data.userName,
        userEmail: data.userEmail,
        status: 'confirmed',
        registeredAt: new Date(),
        updatedAt: new Date()
      };

      const insertedId = await this.mongoService.insertOne<RSVP>(
        this.collectionName,
        rsvp
      );

      // Send confirmation notification
      await this.notificationAdapter.notifyOrganizer(
        data.userId,
        `Your RSVP for the event has been confirmed!`,
        NotificationType.RSVP_CONFIRMATION,
        data.eventId
      );

      return insertedId;
    } catch (error) {
      throw new BadRequestException(`Failed to create RSVP: ${error.message}`);
    }
  }

  /**
   * Get all RSVPs for a specific event
   */
  async getEventRsvps(eventId: string): Promise<RSVP[]> {
    try {
      return await this.mongoService.findAll<RSVP>(
        this.collectionName,
        { eventId }
      );
    } catch (error) {
      throw new BadRequestException(`Failed to retrieve RSVPs: ${error.message}`);
    }
  }

  /**
   * Get user's RSVPs
   */
  async getUserRsvps(userId: string): Promise<RSVP[]> {
    try {
      return await this.mongoService.findAll<RSVP>(
        this.collectionName,
        { userId }
      );
    } catch (error) {
      throw new BadRequestException(`Failed to retrieve user RSVPs: ${error.message}`);
    }
  }

  /**
   * Cancel an RSVP
   */
  async cancelRsvp(eventId: string, userId: string): Promise<boolean> {
    try {
      const rsvp = await this.mongoService.findOne<RSVP>(
        this.collectionName,
        { eventId, userId }
      );

      if (!rsvp) {
        throw new NotFoundException('RSVP not found');
      }

      const updated = await this.mongoService.updateOne<RSVP>(
        this.collectionName,
        { _id: rsvp._id },
        { $set: { status: 'cancelled', updatedAt: new Date() } }
      );

      if (updated) {
        await this.notificationAdapter.notifyOrganizer(
          userId,
          'Your RSVP has been cancelled.',
          NotificationType.RSVP_CONFIRMATION,
          eventId
        );
      }

      return updated;
    } catch (error) {
      throw new BadRequestException(`Failed to cancel RSVP: ${error.message}`);
    }
  }

  /**
   * Get RSVP count for an event
   */
  async getEventRsvpCount(eventId: string): Promise<number> {
    try {
      const rsvps = await this.getEventRsvps(eventId);
      return rsvps.length;
    } catch (error) {
      throw new BadRequestException(`Failed to get RSVP count: ${error.message}`);
    }
  }
}
```

**File:** `apps/user-rsvp/src/rsvp.controller.ts` (new implementation)
```typescript
import { 
  Controller, 
  Get, 
  Post, 
  Delete, 
  Body, 
  Param,
  HttpCode,
  HttpStatus 
} from '@nestjs/common';
import { RsvpService, CreateRsvpRequest, RSVP } from './rsvp.service';
import { ObjectId } from 'mongodb';

@Controller('rsvps')
export class RsvpController {
  constructor(private readonly rsvpService: RsvpService) {}

  /**
   * POST /rsvps - Create a new RSVP
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createRsvp(@Body() data: CreateRsvpRequest): Promise<{ id: ObjectId; message: string }> {
    const id = await this.rsvpService.createOrUpdateRsvp(data);
    return {
      id,
      message: 'RSVP created successfully'
    };
  }

  /**
   * GET /rsvps/event/:eventId - Get all RSVPs for an event
   */
  @Get('event/:eventId')
  async getEventRsvps(@Param('eventId') eventId: string): Promise<RSVP[]> {
    return this.rsvpService.getEventRsvps(eventId);
  }

  /**
   * GET /rsvps/event/:eventId/count - Get RSVP count for an event
   */
  @Get('event/:eventId/count')
  async getEventRsvpCount(@Param('eventId') eventId: string): Promise<{ count: number }> {
    const count = await this.rsvpService.getEventRsvpCount(eventId);
    return { count };
  }

  /**
   * GET /rsvps/user/:userId - Get user's RSVPs
   */
  @Get('user/:userId')
  async getUserRsvps(@Param('userId') userId: string): Promise<RSVP[]> {
    return this.rsvpService.getUserRsvps(userId);
  }

  /**
   * DELETE /rsvps/:eventId/:userId - Cancel an RSVP
   */
  @Delete(':eventId/:userId')
  async cancelRsvp(
    @Param('eventId') eventId: string,
    @Param('userId') userId: string
  ): Promise<{ success: boolean; message: string }> {
    const success = await this.rsvpService.cancelRsvp(eventId, userId);
    return {
      success,
      message: success ? 'RSVP cancelled successfully' : 'Failed to cancel RSVP'
    };
  }
}
```

**Benefits:**
✅ Complete bounded context implementation
✅ Proper RSVP domain logic
✅ Functional microservice
✅ Can be independently deployed and tested
✅ Follows DDD principles

---

## RED FLAG #5: CREDENTIALS HARDCODED IN SOURCE CODE (Security Vulnerability)

### Design Issue
**Problem Code Location:** `libs/mongo/src/mongo.service.ts` (line 14)

```typescript
const uri = process.env.MONGODB_URI || 'mongodb+srv://gaurav:80xNgMwwKue2UEQE@cluster0.nire4b7.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0';
```

### What is the Design Red Flag?

**Issue:** Database credentials hardcoded in source code violates:
- **Security Principle** - Credentials exposed in version control
- **12-Factor App** - Configuration should be environment-specific
- **Principle of Least Privilege** - Credentials accessible to all developers

### Problems Created:
1. **Critical security breach**: Production credentials exposed
2. **Password rotation impossible**: Credentials fixed in code
3. **Account compromise**: Anyone with repo access gets DB access
4. **Compliance violations**: GDPR, PCI-DSS, SOC2 violations

### Proposed Solution

**Design Principle Applied:** Secure Configuration Management + Environment Isolation

**File:** `libs/config/src/database-config.service.ts` (new file)
```typescript
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class DatabaseConfigService {
  constructor(private configService: ConfigService) {}

  getMongoUri(): string {
    const uri = this.configService.get<string>('MONGODB_URI');
    
    if (!uri) {
      throw new Error(
        'MONGODB_URI environment variable is not set. ' +
        'Please provide a valid MongoDB connection string.'
      );
    }

    return uri;
  }

  getDatabaseName(): string {
    return this.configService.get<string>('MONGODB_DB_NAME', 'campus-event-planner');
  }

  isLocalDevelopment(): boolean {
    const node_env = this.configService.get<string>('NODE_ENV', 'development');
    return node_env === 'development';
  }
}
```

**Updated MongoService:** `libs/mongo/src/mongo.service.ts`
```typescript
import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { MongoClient, Db, Collection, Filter, UpdateFilter, OptionalUnlessRequiredId, Document, WithId } from 'mongodb';
import { DatabaseConfigService } from '@app/config/database-config.service';

@Injectable()
export class MongoService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MongoService.name);
  private client: MongoClient;
  private db: Db;

  constructor(private readonly databaseConfig: DatabaseConfigService) {}

  async onModuleInit() {
    try {
      const uri = this.databaseConfig.getMongoUri();
      const dbName = this.databaseConfig.getDatabaseName();

      this.client = new MongoClient(uri);
      await this.client.connect();
      this.db = this.client.db(dbName);

      this.logger.log(`✅ Connected to MongoDB database: ${dbName}`);
    } catch (error) {
      this.logger.error(
        `❌ Failed to connect to MongoDB: ${error.message}`,
        error.stack
      );
      throw error;
    }
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.close();
      this.logger.log('MongoDB connection closed');
    }
  }

  // ... rest of methods remain the same ...
}
```

**.env file** (DO NOT commit to version control)
```
NODE_ENV=development
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB_NAME=campus-event-planner
```

**.env.example** (Commit this to version control)
```
NODE_ENV=development
MONGODB_URI=mongodb+srv://username:password@your-cluster.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB_NAME=campus-event-planner
```

**.gitignore** (Update to exclude sensitive files)
```
.env
.env.local
.env.*.local
node_modules/
dist/
coverage/
```

**Benefits:**
✅ Credentials not exposed in version control
✅ Environment-specific configurations
✅ Easy credential rotation
✅ Follows 12-Factor App principles
✅ Compliant with security standards

---

## SUMMARY TABLE

| Red Flag | Root Cause | Design Principle | Solution |
|----------|-----------|------------------|----------|
| #1: Hardcoded Service URLs | Tight Coupling | Dependency Inversion Principle | Configuration Service + Environment Variables |
| #2: Magic Strings (Notification Types) | Scattered Constants | Single Source of Truth + DRY | Enums + Centralized Types |
| #3: Scattered External Service Calls | Mixed Concerns | Single Responsibility Principle | Service Adapters + Separation of Concerns |
| #4: Incomplete Microservices | Skeleton Implementation | Domain-Driven Design | Complete Service Implementation |
| #5: Hardcoded Credentials | Security Vulnerability | Secure Configuration Management | Environment-based Configuration Service |

---

## IMPLEMENTATION PRIORITY

1. **HIGH PRIORITY** (Security-critical):
   - Fix Red Flag #5: Move credentials to environment variables

2. **HIGH PRIORITY** (Architecture):
   - Fix Red Flag #1: Implement configuration service
   - Fix Red Flag #3: Create service adapters

3. **MEDIUM PRIORITY** (Maintainability):
   - Fix Red Flag #2: Centralize magic strings
   - Fix Red Flag #4: Complete microservice implementations

---

## DESIGN PRINCIPLES APPLIED

1. **Single Responsibility Principle (SRP)**: Each class has one reason to change
2. **Dependency Inversion Principle (DIP)**: Depend on abstractions, not concrete implementations
3. **Don't Repeat Yourself (DRY)**: Single source of truth for configuration and constants
4. **Open/Closed Principle (OCP)**: Open for extension, closed for modification
5. **Domain-Driven Design (DDD)**: Complete bounded context implementations
6. **Separation of Concerns**: Business logic separate from infrastructure concerns
7. **Secure by Default**: Credentials managed securely through environment variables

