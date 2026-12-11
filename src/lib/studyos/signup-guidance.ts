import { z } from "zod";

// Only fixed validation flags may cross the AI boundary. No raw field values.
export const signupGuidanceSchema = z.object({
  nameMissing: z.boolean(),
  nameTooLong: z.boolean(),
  emailMissing: z.boolean(),
  emailInvalid: z.boolean(),
  emailHasWhitespace: z.boolean(),
  termsAccepted: z.boolean(),
}).strict();

export function signupGuidanceFlags(name: string, email: string, termsAccepted: boolean) {
  return signupGuidanceSchema.parse({
    nameMissing: !name.trim(),
    nameTooLong: name.trim().length > 100,
    emailMissing: !email.trim(),
    emailInvalid: Boolean(email.trim()) && !z.string().email().safeParse(email.trim()).success,
    emailHasWhitespace: /\s/.test(email),
    termsAccepted,
  });
}