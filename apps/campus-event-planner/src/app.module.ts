import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HttpModule } from '@nestjs/axios';
import { MongoModule } from '@app/mongo/mongo.module';

@Module({
  imports: [MongoModule, HttpModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
