import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../auth/current-user.decorator';
import type { RequestUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DiscordService } from './discord.service';

@Controller('auth/discord')
export class DiscordController {
  constructor(private readonly service: DiscordService) {}

  /**
   * The (authenticated) launcher calls this to get the Discord authorization
   * URL, then opens it in the system browser.
   */
  @Get('start')
  @UseGuards(JwtAuthGuard)
  start(@CurrentUser() user: RequestUser) {
    return this.service.startLinkFlow(user.sub);
  }

  /**
   * Discord redirects here after authorization. No JWT: the user is identified
   * by the `state` stored at `start` time. Returns a simple HTML page; the
   * launcher detects the link by polling GET /v1/auth/me.
   */
  @Get('callback')
  async callback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Query('error_description') errorDescription: string | undefined,
    @Res() res: Response,
  ) {
    if (error) {
      return res
        .status(HttpStatus.BAD_REQUEST)
        .type('html')
        .send(renderHtml(false, errorDescription ?? error));
    }
    if (!code || !state) {
      return res
        .status(HttpStatus.BAD_REQUEST)
        .type('html')
        .send(renderHtml(false, 'Missing parameters.'));
    }
    try {
      await this.service.completeLinkFlow(code, state);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected error.';
      return res
        .status(HttpStatus.BAD_REQUEST)
        .type('html')
        .send(renderHtml(false, message));
    }
    return res.type('html').send(renderHtml(true, null));
  }

  /** Unlink. DELETE is what the launcher sends; POST is accepted as an alias. */
  @Delete('unlink')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  async unlink(@CurrentUser() user: RequestUser) {
    await this.service.unlink(user.sub);
  }

  @Post('unlink')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  async unlinkPost(@CurrentUser() user: RequestUser) {
    await this.service.unlink(user.sub);
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderHtml(success: boolean, message: string | null): string {
  const title = success ? 'Discord account linked' : 'Linking failed';
  const body = success
    ? 'You can close this tab and go back to the Cursed Floors launcher.'
    : `Something went wrong: ${escapeHtml(message ?? 'unknown error')}`;
  const accent = success ? '#7c3aed' : '#ef4444';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${title} — Cursed Floors</title>
<style>
  :root { color-scheme: dark; }
  body {
    margin: 0;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: radial-gradient(ellipse at top, #2a1450 0%, #07070b 70%);
    color: #e5e7eb;
    font-family: "Inter", system-ui, sans-serif;
  }
  .card {
    max-width: 420px;
    padding: 32px 28px;
    border-radius: 12px;
    background: #0e0e14;
    border: 1px solid #211d2a;
    text-align: center;
  }
  .badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: ${accent}1A;
    color: ${accent};
    font-size: 24px;
    margin-bottom: 16px;
  }
  h1 { margin: 0 0 8px; font-size: 20px; }
  p { margin: 0; color: #9ca3af; line-height: 1.55; font-size: 14px; }
</style>
</head>
<body>
  <div class="card">
    <div class="badge">${success ? '&#10003;' : '!'}</div>
    <h1>${title}</h1>
    <p>${body}</p>
  </div>
</body>
</html>`;
}
