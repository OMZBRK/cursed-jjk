import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { CursedValidationPipe } from './common/pipes/validation.pipe';

async function bootstrap() {
  // In production CORS is expected to be handled by the reverse proxy (if a
  // browser client ever needs it — the Tauri launcher talks to the API from
  // Rust and is not subject to CORS). Enabling it here as well would make the
  // proxy and Nest both emit Access-Control-Allow-Origin, which browsers reject.
  //
  // In local dev (no proxy) Nest reflects the request origin so the launcher
  // dev server (`http://localhost:1420`, `tauri://localhost`) works.
  const isProd = process.env.NODE_ENV === 'production';
  const app = await NestFactory.create(AppModule, {
    cors: isProd ? false : { origin: true, credentials: true },
  });

  app.setGlobalPrefix('v1');
  app.useGlobalPipes(new CursedValidationPipe());

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`[cursed-api] listening on http://localhost:${port}/v1`);
}

void bootstrap();
