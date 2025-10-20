import { Controller, Get, Post, Body, Param, HttpCode, HttpStatus } from '@nestjs/common';
import { UserService, CreateUser, User } from './user.service';
import { ObjectId } from 'mongodb';

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  /**
   * POST /users - Create a new user
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createUser(@Body() userData: CreateUser): Promise<{ id: ObjectId; message: string }> {
    const id = await this.userService.createUser(userData);
    return {
      id,
      message: 'User created successfully'
    };
  }

  /**
   * GET /users/:id - Get user by ID
   */
  @Get(':id')
  async getUser(@Param('id') id: string): Promise<User> {
    return this.userService.getUser(id);
  }

  /**
   * GET /users/:id/role - Get user role (for authorization)
   */
  @Get(':id/role')
  async getUserRole(@Param('id') id: string): Promise<{ role: string }> {
    const user = await this.userService.getUser(id);
    return { role: user.role || 'student' };
  }
}