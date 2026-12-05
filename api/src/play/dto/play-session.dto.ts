import { IsOptional, IsString, Matches } from 'class-validator';
import { SERVER_ID_PATTERN } from '../play.service';

/**
 * Optional body of `POST /v1/play/session`. Without a body the token targets
 * the API's default server (`CURSED_SERVER_ID`).
 *
 * `serveur` (field name kept for launcher compatibility): id of the server the
 * launcher is about to join. It must be listed in `CURSED_SERVER_IDS` or equal
 * `CURSED_SERVER_ID`; otherwise 400.
 */
export class PlaySessionDto {
  @IsOptional()
  @IsString()
  @Matches(SERVER_ID_PATTERN, {
    message:
      'Invalid server id: lowercase letters, digits and dashes, 32 characters max.',
  })
  serveur?: string;
}
