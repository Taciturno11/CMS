import { randomUUID } from "node:crypto";
import type { DatabaseConnection } from "../../database/database.types";
import type { AuthRole, OtpChallengeRecord, OtpPurpose, PublicUser, UserRecord } from "./auth.types";

type ClientRecord = {
  id: string;
  name: string;
  tax_id: string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

type CreateUserInput = {
  name: string;
  email: string;
  username: string;
  passwordHash: string;
  role: AuthRole;
  clientId: string | null;
  isActive?: boolean;
};

type UpsertClientInput = {
  name: string;
  taxId: string | null;
  status?: string;
};

type CreateOtpChallengeInput = {
  userId: string;
  email: string;
  purpose: OtpPurpose;
  codeHash: string;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
};

export class AuthRepository {
  constructor(private readonly db: DatabaseConnection) {}

  async findUserByEmail(email: string) {
    return this.db<UserRecord>("users")
      .whereRaw("LOWER(email) = ?", [email.trim().toLowerCase()])
      .first();
  }

  async findActiveUserById(id: string) {
    return this.db<UserRecord>("users")
      .where({ id, is_active: true })
      .first();
  }

  async findUserById(id: string) {
    return this.db<UserRecord>("users").where({ id }).first();
  }

  async findClientByName(name: string) {
    return this.db<ClientRecord>("clients")
      .whereRaw("LOWER(name) = ?", [name.trim().toLowerCase()])
      .first();
  }

  async createClient(input: UpsertClientInput) {
    const now = new Date();
    const record = {
      id: randomUUID(),
      name: input.name,
      tax_id: input.taxId,
      status: input.status ?? "active",
      created_at: now,
      updated_at: now,
    };

    await this.db("clients").insert(record);
    return this.db<ClientRecord>("clients").where({ id: record.id }).first();
  }

  async updateClient(clientId: string, input: UpsertClientInput) {
    const now = new Date();
    await this.db("clients").where({ id: clientId }).update({
      name: input.name,
      tax_id: input.taxId,
      status: input.status ?? "active",
      updated_at: now,
    });

    return this.db<ClientRecord>("clients").where({ id: clientId }).first();
  }

  async updateLastLoginAt(id: string) {
    const now = new Date();
    await this.db("users").where({ id }).update({
      last_login_at: now,
      updated_at: now,
    });
  }

  async updateTwoFactorSettings(
    userId: string,
    input: {
      enabled: boolean;
      method: "email" | null;
      enabledAt: Date | null;
    },
  ) {
    const now = new Date();
    await this.db("users").where({ id: userId }).update({
      two_factor_enabled: input.enabled,
      two_factor_method: input.method,
      two_factor_enabled_at: input.enabledAt,
      updated_at: now,
    });

    return this.findActiveUserById(userId);
  }

  async createOtpChallenge(input: CreateOtpChallengeInput) {
    const now = new Date();
    const record = {
      id: randomUUID(),
      user_id: input.userId,
      email: input.email,
      purpose: input.purpose,
      code_hash: input.codeHash,
      expires_at: input.expiresAt,
      consumed_at: null,
      attempts_count: 0,
      resend_count: 0,
      last_sent_at: now,
      ip_address: input.ipAddress,
      user_agent: input.userAgent,
      created_at: now,
      updated_at: now,
    };

    await this.db("auth_otp_challenges").insert(record);
    return this.findOtpChallengeById(record.id);
  }

  async findOtpChallengeById(id: string) {
    return this.db<OtpChallengeRecord>("auth_otp_challenges")
      .where({ id })
      .first();
  }

  async incrementOtpAttempts(challengeId: string) {
    const now = new Date();
    await this.db("auth_otp_challenges")
      .where({ id: challengeId })
      .increment("attempts_count", 1)
      .update({ updated_at: now });

    return this.findOtpChallengeById(challengeId);
  }

  async markOtpChallengeConsumed(challengeId: string) {
    const now = new Date();
    await this.db("auth_otp_challenges").where({ id: challengeId }).update({
      consumed_at: now,
      updated_at: now,
    });

    return this.findOtpChallengeById(challengeId);
  }

  async refreshOtpChallenge(
    challengeId: string,
    input: {
      codeHash: string;
      expiresAt: Date;
      userAgent: string | null;
      ipAddress: string | null;
    },
  ) {
    const now = new Date();
    await this.db("auth_otp_challenges")
      .where({ id: challengeId })
      .increment("resend_count", 1)
      .update({
        code_hash: input.codeHash,
        expires_at: input.expiresAt,
        last_sent_at: now,
        user_agent: input.userAgent,
        ip_address: input.ipAddress,
        attempts_count: 0,
        updated_at: now,
      });

    return this.findOtpChallengeById(challengeId);
  }

  async createUser(input: CreateUserInput) {
    const now = new Date();
    const record = {
      id: randomUUID(),
      name: input.name,
      email: input.email,
      username: input.username,
      password_hash: input.passwordHash,
      role: input.role,
      client_id: input.clientId,
      is_active: input.isActive ?? true,
      last_login_at: null,
      created_at: now,
      updated_at: now,
    };

    await this.db("users").insert(record);
    return this.findActiveUserById(record.id);
  }

  async updateUserCredentials(
    userId: string,
    input: Pick<CreateUserInput, "name" | "email" | "username" | "passwordHash" | "role" | "clientId">,
  ) {
    const now = new Date();
    await this.db("users").where({ id: userId }).update({
      name: input.name,
      email: input.email,
      username: input.username,
      password_hash: input.passwordHash,
      role: input.role,
      client_id: input.clientId,
      is_active: true,
      updated_at: now,
    });

    return this.findActiveUserById(userId);
  }

  toPublicUser(user: Pick<UserRecord, "id" | "name" | "email" | "role" | "client_id">): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      clientId: user.client_id,
      twoFactorEnabled: "two_factor_enabled" in user ? Boolean((user as UserRecord).two_factor_enabled) : false,
      twoFactorMethod: "two_factor_method" in user ? ((user as UserRecord).two_factor_method ?? null) : null,
    };
  }
}
