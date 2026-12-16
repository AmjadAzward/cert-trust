import { z } from 'zod';

export const designSchema = z.object({
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  layout: z.enum(['classic', 'modern']),
  signer: z.string().trim().max(70),
  logo: z
    .string()
    .max(150000)
    .regex(/^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/)
    .optional(),
});
export type Design = z.infer<typeof designSchema>;
export const standardDesign: Design = { accent: '#5231bd', layout: 'classic', signer: '' };
