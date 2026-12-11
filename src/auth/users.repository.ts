import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { users, type UserRow } from '../db/schema.js';

export type User = Omit<UserRow, 'passwordHash'>;

@Injectable()
export class UsersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  private strip({ passwordHash: _hash, ...user }: UserRow): User {
    return user;
  }

  async findById(id: string): Promise<User | null> {
    const [row] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return row ? this.strip(row) : null;
  }

  async findCredentials(email: string): Promise<{ user: User; passwordHash: string } | null> {
    const [row] = await this.db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
    return row ? { user: this.strip(row), passwordHash: row.passwordHash } : null;
  }

  /** Inserta el admin solo si no existe (idempotente y seguro con arranques concurrentes). */
  async createIfMissing(email: string, passwordHash: string, role: string): Promise<boolean> {
    const rows = await this.db
      .insert(users)
      .values({ email: email.toLowerCase(), passwordHash, role })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id });
    return rows.length > 0;
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.db.update(users).set({ passwordHash }).where(eq(users.id, id));
  }
}
