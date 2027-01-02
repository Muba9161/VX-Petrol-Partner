import { SignJWT, jwtVerify } from "jose";
import { getServerEnv } from "@/server/config/env";
import type { SystemRole } from "@/db/schema/enums";

export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionJwtPayload {
  sub: string;
  jti: string;
  sysRole: SystemRole;
}

function getJwtSecretKey(): Uint8Array {
  return new TextEncoder().encode(getServerEnv().JWT_SECRET);
}

export async function signSessionJwt(payload: SessionJwtPayload): Promise<string> {
  return new SignJWT({ sysRole: payload.sysRole })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setJti(payload.jti)
    .setIssuer("vx-petrol-partner")
    .setAudience("vx-petrol-partner")
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getJwtSecretKey());
}

export async function verifySessionJwt(token: string): Promise<SessionJwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey(), {
      issuer: "vx-petrol-partner",
      audience: "vx-petrol-partner",
    });
    if (
      typeof payload.sub !== "string" ||
      typeof payload.jti !== "string" ||
      typeof payload.sysRole !== "string"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      jti: payload.jti,
      sysRole: payload.sysRole as SystemRole,
    };
  } catch {
    return null;
  }
}
