import { Injectable, NotFoundException } from '@nestjs/common';
import { toPublicUser, type PublicUser } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MeService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string): Promise<PublicUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found.');
    return toPublicUser(user);
  }

  /** Updates the display name and returns the applied value. */
  async updateProfile(
    userId: string,
    displayName: string,
  ): Promise<{ displayName: string }> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { displayName: displayName.trim() },
      select: { displayName: true },
    });
    return { displayName: user.displayName ?? '' };
  }
}
