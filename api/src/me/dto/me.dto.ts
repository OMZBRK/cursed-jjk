import { IsString, Length, Matches } from 'class-validator';

export class UpdateProfileDto {
  /** Display name (the Minecraft username itself cannot be changed). */
  @IsString()
  @Length(2, 24)
  @Matches(/^[\p{L}\p{N} '_.-]+$/u, {
    message: "displayName: letters, digits, spaces and - _ . ' only",
  })
  displayName!: string;
}
