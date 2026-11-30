import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import type { ErrorRequestHandler } from "express";
import { getPool } from "./db/pool";
import complaintsRouter from "./routes/complaints";
import complaintTrackingRouter from "./routes/complaintTracking";
import inspectionsRouter from "./routes/inspections";
import officersRouter from "./routes/officers";
import projectsRouter from "./routes/projects";

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());
app.use("/api/complaints", complaintTrackingRouter);
app.use("/api/complaints", complaintsRouter);
app.use("/api/officers", officersRouter);
app.use("/api/officers/inspections", inspectionsRouter);
app.use("/api/projects", projectsRouter);

app.get("/api/health", (_request, response) => {
  response.json({
    status: "ok",
    message: "GramWatch backend is running",
  });
});

app.get("/api/health/database", async (_request, response) => {
  if (!process.env.DATABASE_URL?.trim()) {
    console.error("Database health check failed: DATABASE_URL is not configured.");
    return response.status(503).json({
      status: "error",
      message: "Database is not configured",
    });
  }

  try {
    await getPool().query("SELECT 1");
    return response.json({
      status: "ok",
      message: "Database connection is healthy",
    });
  } catch {
    console.error("Database health check failed: PostgreSQL is unavailable.");
    return response.status(503).json({
      status: "error",
      message: "Database connection unavailable",
    });
  }
});

const jsonBodyErrorHandler: ErrorRequestHandler = (
  error,
  _request,
  response,
  next,
) => {
  if (isBodyParserError(error, "entity.parse.failed")) {
    return response.status(400).json({
      error: "Request body must be valid JSON.",
    });
  }

  if (isBodyParserError(error, "entity.too.large")) {
    return response.status(413).json({
      error: "Request body is too large.",
    });
  }

  return next(error);
};

function isBodyParserError(error: unknown, type: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    error.type === type
  );
}

app.use(jsonBodyErrorHandler);

app.listen(port, () => {
  console.log(`GramWatch backend is running on port ${port}`);
});
