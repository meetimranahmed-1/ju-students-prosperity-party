import { z } from 'zod';
import { normalizeEthiopianPhone } from './phone';
import { EXACT_DEPARTMENTS } from './types';

export const ethiopianPhoneSchema = z
  .string()
  .trim()
  .min(9, 'Phone number is too short')
  .transform((val, ctx) => {
    const result = normalizeEthiopianPhone(val);
    if (!result.valid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: result.error,
      });
      return z.NEVER;
    }
    return result.normalized;
  });

export const telegramUsernameSchema = z
  .string()
  .trim()
  .optional()
  .default('')
  .transform((val, ctx) => {
    if (!val) return null;
    const stripped = val.replace(/^@+/, '');
    if (!/^[a-zA-Z0-9_]{5,32}$/.test(stripped)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Telegram username must be 5–32 letters, numbers, or underscores.',
      });
      return z.NEVER;
    }
    return '@' + stripped;
  });

export const publicMembershipRequestSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(120, 'Full name must be under 120 characters'),
  department: z.enum(EXACT_DEPARTMENTS, {
    errorMap: () => ({ message: 'Please select a valid Jimma University department.' }),
  }),
  phone: ethiopianPhoneSchema,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address'),
  telegram_username: telegramUsernameSchema,
  consent_given: z.literal(true, {
    errorMap: () => ({
      message: 'You must confirm voluntary membership consent before submitting.',
    }),
  }),
  // Honeypot anti-spam field (must remain empty)
  website: z.string().max(0, 'Spam detected').optional().default(''),
});

export const adminMemberSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(120, 'Full name must be under 120 characters'),
  department: z
    .string()
    .trim()
    .min(2, 'Department is required')
    .max(120, 'Department must be under 120 characters'),
  phone: ethiopianPhoneSchema,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address'),
  telegram_username: telegramUsernameSchema,
});

export const announcementFormSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(8000),
  external_reference: z
    .string()
    .trim()
    .refine((v) => v === '' || /^https?:\/\/.+/i.test(v), 'Reference URL must start with http:// or https://')
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('DRAFT'),
  published_at: z.string().optional().nullable(),
});

export const educationalResourceSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().min(10, 'Description must be at least 10 characters').max(4000),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('DRAFT'),
});

export const proposalFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(180, 'Title must be under 180 characters'),
  category: z.enum(['Policy', 'Event', 'Equipment', 'Initiative', 'Educational']),
  body: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(5000, 'Description must be under 5000 characters'),
  cta_label: z.string().trim().min(1).max(50).default('Learn More'),
  cta_url: z
    .string()
    .trim()
    .refine((val) => val === '' || /^https?:\/\/.+/i.test(val), 'CTA URL must start with http:// or https://')
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  status: z.enum(['DRAFT', 'APPROVED', 'PUBLISHED', 'ARCHIVED']).default('DRAFT'),
});
