import { z } from '../openapi/zod.js';
import { ErrorResponseSchema } from './health.js';

export { ErrorResponseSchema };

export const CreateAssessmentBodySchema = z
  .object({
    website: z.string().min(1).openapi({ example: 'https://www.crestviewfinancial.com' }),
  })
  .openapi('CreateAssessmentBody');

export const CreateAssessmentResponseSchema = z
  .object({
    id: z.string().uuid(),
    status: z.string().openapi({ example: 'searching' }),
  })
  .openapi('CreateAssessmentResponse');

export const AssessmentSummarySchema = z
  .object({
    id: z.string().uuid(),
    status: z.string(),
    websiteDomain: z.string(),
    companyName: z.string().nullable().optional(),
    businessDomain: z.string().nullable().optional(),
    hqCountry: z.string().nullable().optional(),
    employees: z.number().nullable().optional(),
    coverage: z.enum(['biz', 'ext', '247']).nullable().optional(),
    defaultsVersion: z.number().int(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .openapi('AssessmentSummary');

export const ProfileFieldSchema = z
  .object({
    fieldKey: z.string(),
    valueText: z.string().nullable().optional(),
    valueNum: z.number().nullable().optional(),
    unit: z.string().nullable().optional(),
    year: z.number().nullable().optional(),
    sourceUrl: z.string().nullable().optional(),
    sourceTitle: z.string().nullable().optional(),
    confidence: z.enum(['High', 'Medium', 'Low']).nullable().optional(),
    isDefault: z.boolean().optional(),
    editedByUser: z.boolean().optional(),
  })
  .openapi('ProfileField');

export const AssessmentCountrySchema = z
  .object({
    id: z.number().optional(),
    countryCode: z.string(),
    tzName: z.string().nullable().optional(),
    gapHours: z.number().nullable().optional(),
    people: z.number().nullable().optional(),
  })
  .openapi('AssessmentCountry');

export const OffshoreSchema = z
  .object({
    kind: z.enum(['none', 'vendor_india', 'vendor_other', 'own_india']),
    vendorPeople: z.number().nullable().optional(),
    vendorWork: z.string().nullable().optional(),
    sourceUrl: z.string().nullable().optional(),
    confidence: z.enum(['High', 'Medium', 'Low']).nullable().optional(),
  })
  .openapi('OffshorePresence');

export const ProfileResponseSchema = z
  .object({
    assessmentId: z.string().uuid(),
    coverage: z.enum(['biz', 'ext', '247']).nullable().optional(),
    fields: z.array(ProfileFieldSchema),
    countries: z.array(AssessmentCountrySchema),
    offshore: OffshoreSchema.nullable(),
  })
  .openapi('ProfileResponse');

export const UpdateProfileBodySchema = z
  .object({
    coverage: z.enum(['biz', 'ext', '247']).optional(),
    companyName: z.string().optional(),
    businessDomain: z.string().optional(),
    hqCity: z.string().nullable().optional(),
    hqCountry: z.string().optional(),
    hqTz: z.string().optional(),
    hqGapHours: z.number().optional(),
    revenueValue: z.number().nullable().optional(),
    revenueCurrency: z.string().optional(),
    revenueYear: z.number().nullable().optional(),
    opexValue: z.number().nullable().optional(),
    staffCostsValue: z.number().nullable().optional(),
    employees: z.number().nullable().optional(),
    fields: z.array(ProfileFieldSchema).optional(),
    countries: z.array(AssessmentCountrySchema).optional(),
    offshore: OffshoreSchema.optional(),
  })
  .openapi('UpdateProfileBody');

export const InterestsBodySchema = z
  .object({
    interests: z
      .array(z.enum(['cost', 'talent', 'cover', 'vendor', 'scale']))
      .openapi({ example: ['cost', 'talent'] }),
  })
  .openapi('InterestsBody');

export const ModelInputRowSchema = z
  .object({
    functionId: z.string(),
    sourceKind: z.enum(['own', 'vendor']),
    sourceCountry: z.string(),
    people: z.number().optional(),
    peopleOverride: z.number().nullable().optional(),
    costOverrideK: z.number().nullable().optional(),
    sharePct: z.number(),
  })
  .openapi('ModelInputRow');

export const ModelSettingsSchema = z
  .object({
    domain: z.string().optional(),
    coverage: z.enum(['biz', 'ext', '247']).optional(),
    overheadPct: z.number().optional(),
    vendorMarginPct: z.number().optional(),
    hqGapHours: z.number().optional(),
    hqCountry: z.string().optional(),
  })
  .openapi('ModelSettings');

export const UpdateModelBodySchema = z
  .object({
    settings: ModelSettingsSchema,
    inputs: z.array(ModelInputRowSchema),
  })
  .openapi('UpdateModelBody');

export const ModelTotalsSchema = z
  .object({
    people: z.number(),
    costTodayK: z.number().optional(),
    toIndia: z.number(),
    savingK: z.number(),
    savingPct: z.number(),
    readinessBand: z.string(),
    sites: z.number(),
    savingPctOfRevenue: z.number().nullable().optional(),
  })
  .openapi('ModelTotals');

export const UpdateModelResponseSchema = z
  .object({
    rows: z.array(z.record(z.any())),
    totals: ModelTotalsSchema,
    defaultsVersion: z.number().int(),
  })
  .openapi('UpdateModelResponse');

export const GenerateResponseSchema = z
  .object({
    reportId: z.string().uuid(),
  })
  .openapi('GenerateResponse');

export const CreateLeadBodySchema = z
  .object({
    email: z.string().email().openapi({ example: 'dana.ruiz@crestviewfinancial.com' }),
    consent: z.literal(true),
    choice: z.enum(['report', 'call', 'summary']),
  })
  .openapi('CreateLeadBody');

export const CreateLeadResponseSchema = z
  .object({
    leadId: z.string().uuid(),
    emailDomainMatch: z.boolean(),
    choice: z.enum(['report', 'call', 'summary']),
  })
  .openapi('CreateLeadResponse');

export const CallDetailsBodySchema = z
  .object({
    fullName: z.string().min(1),
    role: z.string().min(1),
    phone: z.string().min(1),
    company: z.string().optional(),
    timeframe: z.string().min(1),
    preferredDay: z.string().min(1),
    preferredSlot: z.string().min(1),
    timezone: z.string().min(1),
  })
  .openapi('CallDetailsBody');

export const SummaryResponseSchema = z
  .object({
    status: z.string(),
    summaryMd: z.string().nullable(),
    numbers: z
      .object({
        people: z.any().optional(),
        toIndia: z.any().optional(),
        savingK: z.any().optional(),
        savingPct: z.any().optional(),
        readinessBand: z.any().optional(),
        sites: z.any().optional(),
      })
      .nullable(),
    reportId: z.string().uuid().nullable().optional(),
  })
  .openapi('SummaryResponse');

export const AssessmentIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const LeadIdParamsSchema = z.object({
  leadId: z.string().uuid(),
});
