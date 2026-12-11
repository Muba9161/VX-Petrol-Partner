import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/db";
import {
  ADMIN_PASSWORD_MIN_LENGTH,
  createVorldxAdmin,
  readAdminBootstrapConfig,
} from "@/db/create-admin";
import { runSeed } from "@/db/seed";
import { upsertUser } from "@/db/upsert-user";
import { findUserByEmail, findUserByMobile } from "@/server/auth/auth.repository";

// No database in unit tests: the seed only reaches it after the first (mocked) user upsert.
vi.mock("@/db", () => ({
  getDb: vi.fn(() => ({})),
  closeDbPool: vi.fn(async () => undefined),
}));

vi.mock("@/db/upsert-user", () => ({
  upsertUser: vi.fn(async () => {
    throw new Error("stop after the first user");
  }),
}));

vi.mock("@/server/auth/auth.repository", () => ({
  findUserByMobile: vi.fn(async () => null),
  findUserByEmail: vi.fn(async () => null),
}));

const STRONG_PASSWORD = "Str0ng-Admin-Pass";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("demo seed", () => {
  it("refuses to run when NODE_ENV=production and touches nothing", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await expect(runSeed()).rejects.toThrow(/refuses to run when NODE_ENV=production/);
    expect(upsertUser).not.toHaveBeenCalled();
    expect(getDb).not.toHaveBeenCalled();
  });

  it.each(["development", "test"])("still seeds demo accounts when NODE_ENV=%s", async (nodeEnv) => {
    vi.stubEnv("NODE_ENV", nodeEnv);
    await expect(runSeed()).rejects.toThrow("stop after the first user");
    expect(upsertUser).toHaveBeenCalledWith(
      expect.objectContaining({ email: "admin@vorldx.in", systemRole: "VORLDX_ADMIN" }),
    );
  });
});

describe("readAdminBootstrapConfig", () => {
  const validEnv = {
    VORLDX_ADMIN_EMAIL: " Admin@Example.IN ",
    VORLDX_ADMIN_MOBILE: "98110 22334",
    VORLDX_ADMIN_PASSWORD: STRONG_PASSWORD,
  };

  it("returns normalized credentials", () => {
    expect(readAdminBootstrapConfig(validEnv)).toEqual({
      email: "admin@example.in",
      mobile: "+919811022334",
      password: STRONG_PASSWORD,
    });
  });

  it("names every missing variable", () => {
    expect(() => readAdminBootstrapConfig({ VORLDX_ADMIN_PASSWORD: " " })).toThrow(
      "Set VORLDX_ADMIN_EMAIL, VORLDX_ADMIN_MOBILE, VORLDX_ADMIN_PASSWORD to create the VorldX admin.",
    );
  });

  it("rejects an invalid email or mobile", () => {
    expect(() =>
      readAdminBootstrapConfig({ ...validEnv, VORLDX_ADMIN_EMAIL: "not-an-email" }),
    ).toThrow("VORLDX_ADMIN_EMAIL");
    expect(() =>
      readAdminBootstrapConfig({ ...validEnv, VORLDX_ADMIN_MOBILE: "12345" }),
    ).toThrow("VORLDX_ADMIN_MOBILE");
  });

  it("rejects a weak password without revealing it", () => {
    const weak = "a".repeat(ADMIN_PASSWORD_MIN_LENGTH - 1);
    let message = "";
    try {
      readAdminBootstrapConfig({ ...validEnv, VORLDX_ADMIN_PASSWORD: weak });
    } catch (err) {
      message = err instanceof Error ? err.message : "";
    }
    expect(message).toContain("at least 12 characters");
    expect(message).not.toContain(weak);
    expect(() =>
      readAdminBootstrapConfig({ ...validEnv, VORLDX_ADMIN_PASSWORD: "a".repeat(ADMIN_PASSWORD_MIN_LENGTH) }),
    ).not.toThrow();
  });
});

describe("createVorldxAdmin", () => {
  const config = { email: "admin@example.in", mobile: "+919811022334", password: STRONG_PASSWORD };
  const existingUser = { id: "user-1", systemRole: "USER" } as Awaited<ReturnType<typeof findUserByMobile>>;

  beforeEach(() => {
    vi.mocked(upsertUser).mockResolvedValue({} as Awaited<ReturnType<typeof upsertUser>>);
  });

  it("creates only the admin account through the shared user upsert", async () => {
    await expect(createVorldxAdmin(config)).resolves.toBe("created");
    expect(upsertUser).toHaveBeenCalledTimes(1);
    expect(upsertUser).toHaveBeenCalledWith({
      name: "VorldX Admin",
      email: config.email,
      mobile: config.mobile,
      passwordPlain: STRONG_PASSWORD,
      systemRole: "VORLDX_ADMIN",
    });
  });

  it("leaves an existing admin unchanged", async () => {
    vi.mocked(findUserByMobile).mockResolvedValueOnce({ ...existingUser!, systemRole: "VORLDX_ADMIN" });
    await expect(createVorldxAdmin(config)).resolves.toBe("already_admin");
    expect(upsertUser).not.toHaveBeenCalled();
  });

  it("refuses to reuse another account's mobile or email", async () => {
    vi.mocked(findUserByMobile).mockResolvedValueOnce(existingUser);
    await expect(createVorldxAdmin(config)).rejects.toThrow("VORLDX_ADMIN_MOBILE already belongs");
    vi.mocked(findUserByEmail).mockResolvedValueOnce(existingUser);
    await expect(createVorldxAdmin(config)).rejects.toThrow("VORLDX_ADMIN_EMAIL already belongs");
    expect(upsertUser).not.toHaveBeenCalled();
  });
});
