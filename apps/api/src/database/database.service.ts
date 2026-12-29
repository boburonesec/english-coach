import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super("DATABASE_URL is not configured.");
    this.name = "DatabaseNotConfiguredError";
  }
}

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private client: PrismaClient | null = null;

  // Created on first use so topics and live conversations work without a database.
  getClient(): PrismaClient {
    if (!this.client) {
      const connectionString = process.env.DATABASE_URL?.trim();
      if (!connectionString) {
        throw new DatabaseNotConfiguredError();
      }
      this.client = new PrismaClient({
        adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 5_000 }),
      });
    }
    return this.client;
  }

  async onModuleDestroy(): Promise<void> {
    await this.client?.$disconnect();
  }
}
