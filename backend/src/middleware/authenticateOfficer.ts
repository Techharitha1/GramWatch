import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { getPool } from "../db/pool";
import { getJwtConfiguration } from "../auth/config";

type ActiveOfficer = {
  id: string;
};

const unauthorizedResponse = {
  error: "Invalid or expired access token.",
};

const unavailableResponse = {
  error: "Officer authentication is temporarily unavailable.",
};

export const authenticateOfficer: RequestHandler = async (
  request,
  response,
  next,
) => {
  const configuration = getJwtConfiguration();

  if (!configuration) {
    console.error("Officer authentication configuration is missing or invalid.");
    return response.status(503).json(unavailableResponse);
  }

  const authorization = request.get("authorization");
  const tokenMatch = authorization?.match(/^Bearer\s+(\S+)$/i);

  if (!tokenMatch) {
    return response.status(401).json(unauthorizedResponse);
  }

  let officerId: string;

  try {
    const payload = jwt.verify(tokenMatch[1], configuration.secret, {
      algorithms: ["HS256"],
    });

    if (
      typeof payload === "string" ||
      typeof payload.sub !== "string" ||
      !/^[1-9]\d*$/.test(payload.sub)
    ) {
      return response.status(401).json(unauthorizedResponse);
    }

    officerId = payload.sub;
  } catch {
    return response.status(401).json(unauthorizedResponse);
  }

  try {
    const result = await getPool().query<ActiveOfficer>(
      "SELECT id FROM officers WHERE id = $1 AND is_active = TRUE",
      [officerId],
    );
    const officer = result.rows[0];

    if (!officer) {
      return response.status(401).json(unauthorizedResponse);
    }

    request.officer = { id: officer.id };
    return next();
  } catch {
    console.error("Officer token verification lookup failed.");
    return response.status(503).json(unavailableResponse);
  }
};
