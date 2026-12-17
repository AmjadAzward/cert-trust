import { designSchema } from './design';
import { z } from 'zod';

const expiry = z
  .string()
  .datetime({ offset: true })
  .refine((value) => Date.parse(value) > Date.now(), 'Choose a future date')
  .nullish();

export const certificateCategorySchema = z.enum(['course_completion', 'results', 'club_role']);

export const templateFieldSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[a-z][a-z0-9_]*$/, 'Field key must be snake_case (lowercase letters, digits, underscores)'),
  label: z.string().trim().min(1).max(80),
  type: z.enum(['text', 'number', 'date']).default('text'),
  required: z.boolean().default(true),
  defaultSensitive: z.boolean().default(false),
});

export const createTemplateSchema = z.object({
  design: designSchema.optional(),
  name: z.string().trim().min(2).max(120),
  category: certificateCategorySchema,
  description: z.string().trim().max(500).default(''),
  fieldsSchema: z.array(templateFieldSchema).min(1).max(20),
});

export const fieldValueSchema = z.union([z.string().max(300), z.number().finite(), z.boolean()]);

export const issueCertificateSchema = z.object({
  templateId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(2).max(160),
  category: certificateCategorySchema,
  summary: z.string().trim().max(800).default(''),
  recipientEmail: z.string().trim().email().max(200),
  recipientName: z.string().trim().min(2).max(120),
  recipientUserId: z.string().trim().max(128).optional().nullable(),
  expiresAt: expiry,
  fields: z.record(
    z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[a-z][a-z0-9_]*$/),
    fieldValueSchema,
  ),
});

export const revokeCertificateSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Please provide a revocation reason (at least 3 characters)')
    .max(500),
});

export const createShareSchema = z.object({
  singleUse: z.boolean().default(false),
  certificateId: z.string().uuid(),
  label: z.string().trim().min(1).max(100).default('Employer Verification Link'),
  disclosedFields: z.array(z.string().trim().min(1).max(40)).max(25),
  expiresAt: expiry,
});

export const toggleShareSchema = z.object({
  isActive: z.boolean(),
});

export const aiDraftSchema = z.object({
  language: z.enum(['en', 'si', 'ta']).default('en'),
  cloud: z.boolean().default(false),
  category: certificateCategorySchema,
  title: z.string().trim().min(2).max(160),
  recipientName: z.string().trim().min(1).max(120).optional(),
  fields: z.record(z.string(), fieldValueSchema).optional(),
});

export const batchSchema = issueCertificateSchema
  .array()
  .min(1)
  .max(200)
  .refine(
    (rows) =>
      new Set(
        rows.map((row) => JSON.stringify([row.recipientEmail.toLowerCase(), row.title.toLowerCase()])),
      ).size === rows.length,
    'Duplicate certificate title and recipient email in this batch.',
  );
