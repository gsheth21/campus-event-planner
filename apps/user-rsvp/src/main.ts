import { NestFactory } from '@nestjs/core';
import { UserRsvpModule } from './user-rsvp.module';

async function bootstrap() {
  const app = await NestFactory.create(UserRsvpModule);
  await app.listen(process.env.port ?? 3003);
}
bootstrap();
