import { z } from 'zod';

export const AiFieldSchema = z
  .object({
    value: z.union([z.string(), z.number(), z.null()]),
    unit: z.string().nullable().optional(),
    year: z.number().nullable().optional(),
    sourceUrl: z.string().nullable().optional(),
    sourceTitle: z.string().nullable().optional(),
    confidence: z.enum(['High', 'Medium', 'Low']).nullable().optional(),
  })
  .nullable();

export const SearchResultSchema = z.object({
  companyName: AiFieldSchema,
  businessDomain: AiFieldSchema,
  hqCity: AiFieldSchema,
  hqCountry: AiFieldSchema,
  hqTz: AiFieldSchema,
  hqGapHours: AiFieldSchema,
  revenue: AiFieldSchema,
  revenueCurrency: AiFieldSchema,
  opex: AiFieldSchema,
  staffCosts: AiFieldSchema,
  employees: AiFieldSchema,
  countries: z
    .array(
      z.object({
        countryCode: z.string(),
        tzName: z.string().nullable().optional(),
        gapHours: z.number().nullable().optional(),
        people: z.number().nullable().optional(),
      }),
    )
    .optional()
    .default([]),
  offshore: z
    .object({
      kind: z.enum(['none', 'vendor_india', 'vendor_other', 'own_india']),
      vendorPeople: z.number().nullable().optional(),
      vendorWork: z.string().nullable().optional(),
      sourceUrl: z.string().nullable().optional(),
      confidence: z.enum(['High', 'Medium', 'Low']).nullable().optional(),
    })
    .optional()
    .default({ kind: 'none' }),
});

export const SummaryResultSchema = z.object({
  summaryMd: z.string(),
});

export const DetailedReportSchema = z.object({
  sections: z.array(
    z.object({
      num: z.number(),
      title: z.string(),
      markdown: z.string(),
    }),
  ),
});
