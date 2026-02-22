import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const SCRYPT_PREFIX = "scrypt";
const SALT_BYTES = 16;
const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = {
  cost: 16384,
  blockSize: 8,
  parallelization: 1,
  maxmem: 32 * 1024 * 1024,
} as const;

function getPasswordPepper() {
  return process.env.PASSWORD_PEPPER?.trim() ?? "";
}

function applyPasswordPepper(password: string, pepper: string) {
  if (!pepper) {
    return password;
  }
  return `${password}:${pepper}`;
}

function scryptAsync(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(derivedKey);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const pepperedPassword = applyPasswordPepper(password, getPasswordPepper());
  const salt = randomBytes(SALT_BYTES);
  const derived = await scryptAsync(pepperedPassword, salt);
  return `${SCRYPT_PREFIX}$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}

async function verifyPasswordWithSalt(
  password: string,
  salt: Buffer,
  expected: Buffer,
) {
  const actual = await scryptAsync(password, salt);
  if (actual.length !== expected.length) {
    return false;
  }

  return timingSafeEqual(actual, expected);
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== SCRYPT_PREFIX) {
    return false;
  }

  const [, saltEncoded, hashEncoded] = parts;

  let salt: Buffer;
  let expected: Buffer;

  try {
    salt = Buffer.from(saltEncoded, "base64url");
    expected = Buffer.from(hashEncoded, "base64url");
  } catch {
    return false;
  }

  if (salt.length === 0 || expected.length !== KEY_LENGTH) {
    return false;
  }

  const pepper = getPasswordPepper();
  const pepperedPassword = applyPasswordPepper(password, pepper);

  const withPepperMatched = await verifyPasswordWithSalt(pepperedPassword, salt, expected);
  if (withPepperMatched) {
    return true;
  }

  if (!pepper) {
    return false;
  }

  // Backward compatibility for old hashes generated before PASSWORD_PEPPER rollout.
  return verifyPasswordWithSalt(password, salt, expected);
}
