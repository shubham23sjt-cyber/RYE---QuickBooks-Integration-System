import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();

  // Global error logger
  app.useGlobalFilters({
    catch(exception: any, host: any) {
      const ctx = host.switchToHttp();
      const response = ctx.getResponse();
      const request = ctx.getRequest();

      const status =
        typeof exception.getStatus === 'function' ? exception.getStatus() : 500;
      const message =
        exception.response?.message ||
        exception.message ||
        'Internal Server Error';

      console.error('CRITICAL ERROR:', {
        url: request.url,
        method: request.method,
        status,
        error: message,
        stack: exception.stack,
      });
      response.status(status).json({
        statusCode: status,
        message: status === 500 ? 'Internal Server Error' : message,
      });
    },
  } as any);

  // Request/Response Logger
  app.use((req, res, next) => {
    const start = Date.now();
    console.log(`[REQ] ${req.method} ${req.url}`);
    if (['POST', 'PATCH', 'PUT'].includes(req.method)) {
      console.log('BODY:', JSON.stringify(req.body, null, 2));
    }

    const oldSend = res.send;
    res.send = function (data) {
      console.log(
        `[RES] ${req.method} ${req.url} - ${res.statusCode} (${Date.now() - start}ms)`,
      );
      return oldSend.apply(res, arguments);
    };
    next();
  });

  const port = process.env.PORT || 3001;
  await app.listen(port);
  console.log(`Backend Demo running on: http://localhost:${port}`);
}
bootstrap();
