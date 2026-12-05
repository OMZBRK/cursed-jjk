import { ValidationPipe } from '@nestjs/common';

/**
 * Global validation pipe (main.ts): strips unknown properties, rejects requests
 * that carry undeclared fields, and transforms payloads into DTO instances.
 * class-validator's default messages are already in English.
 */
export class CursedValidationPipe extends ValidationPipe {
  constructor() {
    super({ whitelist: true, forbidNonWhitelisted: true, transform: true });
  }
}
