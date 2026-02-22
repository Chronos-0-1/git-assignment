import { z } from "zod";

const emailSchema = z
  .string()
  .max(320)
  .transform((value) => value.trim().toLowerCase())
  .pipe(z.email().max(320));
const passwordSchema = z.string().min(8).max(128);

export const signupBodySchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
  })
  .strict();

export const loginBodySchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1).max(128),
  })
  .strict();

export const authUserSchema = z.object({
  id: z.string().min(1),
  email: z.email(),
});

export type AuthUserDTO = z.infer<typeof authUserSchema>;

export const authResponseSchema = z.object({
  token: z.string().min(1),
  user: authUserSchema,
});

export type AuthResponseDTO = z.infer<typeof authResponseSchema>;

export const meResponseSchema = z.object({
  id: z.string().min(1),
  email: z.email(),
  createdAt: z.string().datetime({ offset: true }),
});

export type MeResponseDTO = z.infer<typeof meResponseSchema>;

export const entitlementItemSchema = z.object({
  key: z.string().min(1),
  status: z.enum(["ACTIVE", "EXPIRED", "REVOKED"]),
  startedAt: z.string().datetime({ offset: true }),
  expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
});

export type EntitlementItemDTO = z.infer<typeof entitlementItemSchema>;
