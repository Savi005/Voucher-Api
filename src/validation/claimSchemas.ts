import { z } from "zod";

export const claimSchema = z.object({
  userId: z.string().min(1).max(40).trim(),
  voucherId: z.string().regex(/^voucher_\d+$/),
  qty: z.number().int().min(1).max(3)
});

export const confirmSchema = z.object({
  userId: z.string().min(1),
  claimId: z.string().regex(/^claim_\d+$/)
});
