import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';

const MC_PROFILE_URL = 'https://api.minecraftservices.com/minecraft/profile';

export interface MinecraftProfile {
  id: string;
  name: string;
}

/**
 * Server-side validation of the Minecraft access token sent by the launcher.
 *
 * Never trust a "user" payload sent by the client: we call Mojang directly to
 * get the authoritative UUID + username.
 */
@Injectable()
export class MojangService {
  private readonly logger = new Logger(MojangService.name);
  private readonly http: AxiosInstance = axios.create({
    timeout: 10_000,
    headers: { 'User-Agent': 'cursed-api/0.0.1' },
  });

  async fetchProfile(mcAccessToken: string): Promise<MinecraftProfile> {
    try {
      const { data, status } = await this.http.get<MinecraftProfile>(
        MC_PROFILE_URL,
        {
          headers: { Authorization: `Bearer ${mcAccessToken}` },
          validateStatus: () => true,
        },
      );

      if (status === 401 || status === 403) {
        throw new HttpException(
          'Microsoft access token is invalid or expired.',
          HttpStatus.UNAUTHORIZED,
        );
      }

      if (status === 404) {
        throw new HttpException(
          'This Microsoft account does not own Minecraft: Java Edition.',
          HttpStatus.FORBIDDEN,
        );
      }

      if (status >= 400) {
        this.logger.warn(`Mojang responded ${status}: ${JSON.stringify(data)}`);
        throw new HttpException(
          'Unable to validate the Minecraft account right now.',
          HttpStatus.BAD_GATEWAY,
        );
      }

      if (!data?.id || !data?.name) {
        throw new HttpException(
          'Invalid response from Mojang.',
          HttpStatus.BAD_GATEWAY,
        );
      }

      return data;
    } catch (err) {
      if (err instanceof HttpException) throw err;
      this.logger.error('Mojang network error', err as Error);
      throw new HttpException(
        'Mojang services are unreachable.',
        HttpStatus.BAD_GATEWAY,
      );
    }
  }
}
