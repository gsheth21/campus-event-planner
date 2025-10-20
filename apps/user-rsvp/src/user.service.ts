import { MongoService } from '@app/mongo/mongo.service';
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ObjectId } from 'mongodb';

export interface User {
  name: string;
  email: string;
  studentId?: string;
  department?: string;
  role?: 'student' | 'organizer' | 'admin';
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUser {
  name: string;
  email: string;
  studentId?: string;
  department?: string;
  role?: 'student' | 'organizer' | 'admin';
}

@Injectable()
export class UserService {
  private readonly collectionName = 'users';

  constructor(private readonly mongoService: MongoService) {}

  /**
   * Create a new user
   */
  async createUser(userData: CreateUser): Promise<ObjectId> {
    try {
      const user: User = {
        ...userData,
        role: userData.role || 'student',
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const insertedId = await this.mongoService.insertOne<User>(
        this.collectionName,
        user
      );

      return insertedId;
    } catch (error) {
      throw new BadRequestException(`Failed to create user: ${error.message}`);
    }
  }

  /**
   * Get user by ID
   */
  async getUser(id: string): Promise<User> {
    try {
      if (!ObjectId.isValid(id)) {
        throw new BadRequestException('Invalid user ID format');
      }

      const user = await this.mongoService.findOne<User>(
        this.collectionName,
        { _id: new ObjectId(id) }
      );

      if (!user) {
        throw new NotFoundException(`User with ID ${id} not found`);
      }

      return user;
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(`Failed to retrieve user: ${error.message}`);
    }
  }

  async isAdmin(userId: string): Promise<boolean> {
    try {
      const user = await this.getUser(userId);
      return user.role === 'admin';
    } catch (error) {
      return false;
    }
  }
}