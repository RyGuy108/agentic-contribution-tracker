import { z } from "zod";

export const ContributionEditSchema = z.object({
  path: z.string().min(1),
  search: z.string().min(1),
  replacement: z.string().min(1),
});

export const ContributionSchema = z.object({
  title: z.string().min(3).max(72),
  reason: z.string().min(3).max(240),
  commitSubject: z.string().min(8).max(72),
  edit: ContributionEditSchema,
});

export const ContributionPlanSchema = z.object({
  contributions: z.array(ContributionSchema).min(5).max(10),
});

export type Contribution = z.infer<typeof ContributionSchema>;
export type ContributionPlan = z.infer<typeof ContributionPlanSchema>;

export interface StackSummary {
  languages: Array<{ language: string; files: number }>;
  packageFiles: string[];
  testFiles: number;
  trackedFiles: number;
}

export interface RepositoryContext {
  root: string;
  remote: string;
  stack: StackSummary;
  files: Array<{ path: string; content: string }>;
}
