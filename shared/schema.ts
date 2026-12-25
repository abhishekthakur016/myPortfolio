import { z } from 'zod';

/** Single source of truth for all editable content. The server validates with it, the client is typed by it. */

const text = (max = 200) => z.string().trim().max(max);
const long = (max = 4000) => z.string().trim().max(max);

/** Blocks javascript:, data: and protocol-relative links. */
export const safeUrl = z
  .string()
  .trim()
  .max(600)
  .refine((v) => v === '' || /^(https?:\/\/|\/(?!\/)|mailto:|tel:)/i.test(v), 'Use a full link that starts with https://');

export const mediaSchema = z.object({
  url: safeUrl,
  thumb: safeUrl.optional(),
  type: z.enum(['image', 'video']),
  alt: text(300).default(''),
  width: z.number().optional(),
  height: z.number().optional(),
});
const media = mediaSchema.nullable();

export const SECTION_IDS = ['about', 'skills', 'work', 'services', 'experience', 'play', 'contact'] as const;

export const siteSchema = z.object({
  profile: z.object({
    name: text(80).min(1, 'Add your name'),
    logo: text(40).min(1, 'Add a logo text'),
    role: text(120),
    location: text(120),
    email: z.email('Enter a valid email address'),
    phone: text(40),
    showPhone: z.boolean(),
    avatar: media,
    resume: z.object({ url: safeUrl, filename: text(200), updatedAt: z.string() }).nullable(),
  }),
  hero: z.object({
    wordmark: text(24).min(1, 'Add the large name'),
    symbol: text(2),
    intro: long(400),
    ctaLabel: text(40),
    portrait: media,
  }),
  about: z.object({
    label: text(40),
    headline: long(300),
    body: long(2000),
    stats: z
      .array(z.object({ value: z.number().min(0).max(1_000_000), prefix: text(8), suffix: text(8), label: long(240) }))
      .max(2, 'The layout has room for two statistics'),
    feature: z.object({ media, title: text(80), caption: text(120) }),
  }),
  skills: z.object({
    label: text(40),
    heading: long(200),
    items: z.array(z.object({ name: text(40).min(1, 'Name this skill'), note: long(240) })).max(40),
  }),
  work: z.object({ label: text(40), heading: text(60), button: text(40) }),
  services: z.object({
    label: text(40),
    heading: long(200),
    items: z.array(z.object({ title: text(80).min(1, 'Name this service'), body: long(600) })).max(20),
  }),
  experience: z.object({
    label: text(40),
    heading: long(200),
    items: z
      .array(
        z.object({
          kind: z.enum(['work', 'education']),
          title: text(120).min(1, 'Add a title'),
          place: text(160),
          start: text(30),
          end: text(30),
          body: long(800),
        }),
      )
      .max(30),
  }),
  play: z.object({ label: text(40), heading: long(120), body: long(300), word: text(12) }),
  contact: z.object({
    label: text(40),
    heading: long(80),
    body: long(400),
    budgets: z.array(text(60)).max(12),
    success: long(240),
  }),
  socials: z.array(z.object({ label: text(40).min(1, 'Name this link'), url: safeUrl })).max(12),
  sections: z
    .array(z.object({ id: z.enum(SECTION_IDS), visible: z.boolean() }))
    .refine((s) => new Set(s.map((x) => x.id)).size === SECTION_IDS.length && s.length === SECTION_IDS.length, 'Each section must appear once'),
  seo: z.object({
    title: text(120).min(1, 'Add a page title'),
    description: long(320),
    siteUrl: safeUrl,
    ogImage: media,
    noindex: z.boolean(),
  }),
  theme: z.object({ accent: z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a colour like #E4551F') }),
});

export const projectSchema = z.object({
  title: text(100).min(1, 'Add a title'),
  slug: z
    .string()
    .trim()
    .max(80)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens'),
  category: text(60),
  year: text(20),
  tagline: long(240),
  featured: z.boolean(),
  cover: media,
  hoverImage: media,
  hero: media,
  overviewHeading: long(200),
  overview: long(4000),
  client: text(120),
  industry: text(120),
  role: text(200),
  deliverables: z.array(text(120)).max(20),
  technologies: z.array(text(60)).max(30),
  objectives: z.array(long(400)).max(12),
  insight: z.object({ heading: long(200), body: long(2000) }),
  process: z.array(z.object({ title: text(120), body: long(2000), media })).max(12),
  gallery: z.array(z.object({ media, caption: text(240), size: z.enum(['full', 'half']) })).max(40),
  outcome: z.object({ heading: long(200), body: long(2000) }),
  credits: z.array(z.object({ label: text(80), value: text(160) })).max(12),
  liveUrl: safeUrl,
  githubUrl: safeUrl,
  seoTitle: text(120),
  seoDescription: long(320),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(100),
  email: z.email('Enter a valid email address').max(200),
  phone: z
    .string()
    .trim()
    .max(30)
    .refine((v) => v === '' || /^[+\d][\d\s().-]{5,}$/.test(v), 'Enter a valid phone number or leave it empty'),
  subject: z.string().trim().min(2, 'Add a subject').max(160),
  budget: z.string().trim().max(60),
  message: z.string().trim().min(10, 'Write at least 10 characters').max(5000),
});

export type Media = z.infer<typeof mediaSchema>;
export type Site = z.infer<typeof siteSchema>;
export type Project = z.infer<typeof projectSchema>;
export type ContactInput = z.infer<typeof contactSchema>;
export type SectionId = (typeof SECTION_IDS)[number];
export type PublicData = { site: Site; projects: Project[]; preview?: boolean };

/** Turns zod issues into { "path.to.field": "message" }. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of error.issues) out[i.path.join('.')] ??= i.message;
  return out;
}
