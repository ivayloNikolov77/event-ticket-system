import { SignJWT, jwtVerify } from "jose";
import { privateKey, publicKey } from "../config/jwt.js";

const ISSUER = "event-ticket-auth";
const AUDIENCE = "event-ticket-system";

export async function generateAccessToken(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(privateKey);
}

export async function verifyAccessToken(token: string) {
  const { payload } = await jwtVerify(token, publicKey, {
    issuer: ISSUER,
    audience: AUDIENCE,
    algorithms: ["RS256"],
  });

  return {
    userId: payload.sub!,
  };
}