import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { StringDecoder } from "node:string_decoder";
import { closePool, getPool } from "../db/pool";

dotenv.config();

const bcryptRounds = 12;

class CliInputError extends Error {}

async function main(): Promise<void> {
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new CliInputError(
      "Run `npm run officer:create` from an interactive terminal.",
    );
  }

  const prompt = createInterface({ input: stdin, output: stdout });
  let employeeId: string;

  try {
    employeeId = (await prompt.question("Employee ID: ")).trim();
  } finally {
    prompt.close();
  }

  if (employeeId.length === 0 || employeeId.length > 64) {
    throw new CliInputError("Employee ID must contain 1 to 64 characters.");
  }

  let password = await promptHiddenPassword("Password (minimum 12 characters): ");

  if (password.trim().length === 0 || Array.from(password).length < 12) {
    throw new CliInputError("Password must contain at least 12 characters.");
  }

  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new CliInputError("Password must not exceed 72 UTF-8 bytes.");
  }

  const passwordHash = await bcrypt.hash(password, bcryptRounds);
  password = "";

  await getPool().query(
    "INSERT INTO officers (employee_id, password_hash) VALUES ($1, $2)",
    [employeeId, passwordHash],
  );

  console.log("Officer account created.");
}

function promptHiddenPassword(message: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const decoder = new StringDecoder("utf8");
    let password = "";
    let settled = false;

    stdout.write(message);
    stdin.setRawMode(true);
    stdin.resume();

    const finish = (error?: Error): void => {
      if (settled) {
        return;
      }

      settled = true;
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");

      if (error) {
        reject(error);
      } else {
        resolve(password);
      }
    };

    const onData = (chunk: Buffer | string): void => {
      const input = decoder.write(
        Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk),
      );

      for (const character of input) {
        if (character === "\u0003") {
          finish(new CliInputError("Password entry cancelled."));
          return;
        }

        if (character === "\r" || character === "\n") {
          finish();
          return;
        }

        if (character === "\u007f" || character === "\b") {
          password = Array.from(password).slice(0, -1).join("");
        } else if (character >= " ") {
          password += character;
        }
      }
    };

    stdin.on("data", onData);
  });
}

void main()
  .catch((error: unknown) => {
    if (error instanceof CliInputError) {
      console.error(error.message);
    } else {
      console.error(
        "Officer account creation failed. Check DATABASE_URL and whether the Employee ID is already in use.",
      );
    }

    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await closePool();
    } catch {
      console.error("Database connection cleanup failed.");
      process.exitCode = 1;
    }
  });
