import { z } from 'zod';

export const serviceSearchSchema = z
  .object({
    query: z.string().trim().max(80, 'Search query must be 80 characters or fewer'),
    location: z.string().trim().max(60, 'Location must be 60 characters or fewer'),
  })
  .superRefine((val, ctx) => {
    if (!val.query && !val.location) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['query'],
        message: 'Enter a service, business name, or city to search.',
      });
    } else if (val.query && val.query.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['query'],
        message: 'Type at least 2 characters for service search.',
      });
    } else if (val.location && val.location.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['location'],
        message: 'Type at least 2 characters for location.',
      });
    }
  });

export type ServiceSearchValues = z.infer<typeof serviceSearchSchema>;
