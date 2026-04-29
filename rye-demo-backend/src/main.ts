import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors(); // Enable CORS for the frontend demo
  const port = process.env.PORT || 3001;
  await app.listen(port);
  console.log(`Backend Demo running on: http://localhost:${port}`);
}
bootstrap();
