import type { Request, Response, NextFunction } from "express";
import { readFile } from "node:fs/promises";
import { importSPKI, jwtVerify } from "jose";

const ISSUER = "event-ticket-auth";
const AUDIENCE = "event-ticket-system";

// Load the public key once when the Gateway starts.
const publicKeyPem = await readFile(
  new URL("../../keys/public.pem", import.meta.url),
  "utf8",
);

const publicKey = await importSPKI(publicKeyPem, "RS256");

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    res.status(401).json({
      error: { message: "Authentication required" },
    });
    return;
  }

  const token = authorization.slice(7);

  try {
    const { payload } = await jwtVerify(token, publicKey, {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: ["RS256"],
    });

    if (!payload.sub) {
      res.status(401).json({
        error: { message: "Invalid access token" },
      });
      return;
    }

    // Never trust a user ID supplied directly by the client.
    delete req.headers["x-user-id"];

    // Set identity from the verified JWT.
    req.headers["x-user-id"] = payload.sub;

    next();
  } catch {
    res.status(401).json({
      error: { message: "Invalid or expired access token" },
    });
  }
}