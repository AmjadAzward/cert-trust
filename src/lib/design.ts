import { z } from 'zod';

const point = z.object({ x: z.number().min(10).max(90), y: z.number().min(12).max(86) });
export const origins = {
  logo: { x: 50, y: 13 },
  title: { x: 50, y: 31 },
  signer: { x: 50, y: 76 },
  qr: { x: 86, y: 76 },
};
export const designSchema = z.object({
  positions: z.object({ logo: point, title: point, signer: point, qr: point }).optional(),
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
