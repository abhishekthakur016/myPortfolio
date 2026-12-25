import { projectSchema, siteSchema, type Project, type PublicData, type Site } from '../shared/schema.ts';
import { seedProjects, seedSite } from '../shared/seed.ts';
import { ProjectModel, SiteModel } from './models.ts';

/** Fills an empty database with the starting content. Never touches existing content. */
export async function ensureSeed() {
  await SiteModel.init();
  if (!(await SiteModel.exists({ key: 'site' }))) {
    const site = siteSchema.parse(seedSite);
    await SiteModel.create({ key: 'site', draft: site, published: site, publishedAt: new Date(), notifyEmail: site.profile.email }).catch((e) => {
      if (e.code !== 11000) throw e; // another copy of the server got there first
    });
    if (!(await ProjectModel.exists({}))) {
      const rows = seedProjects.map((p, order) => {
        const data = projectSchema.parse(p);
        return { order, draft: data, published: data, publishedAt: new Date() };
      });
      await ProjectModel.insertMany(rows);
    }
  }
}

export async function getSiteDoc() {
  const doc = await SiteModel.findOne({ key: 'site' });
  if (!doc) throw new Error('Site content is missing.');
  return doc;
}

/** What visitors receive. With `preview`, a logged-in admin sees drafts instead. */
export async function publicData(preview = false): Promise<PublicData> {
  const [doc, rows] = await Promise.all([getSiteDoc(), ProjectModel.find().sort({ order: 1, _id: 1 }).lean()]);
  const site = structuredClone((preview ? doc.draft : doc.published) as Site);
  if (!site.profile.showPhone) site.profile.phone = '';
  const projects = rows.map((r) => (preview ? r.draft : r.published) as Project | null).filter((p) => p !== null);
  return { site, projects, ...(preview && { preview }) };
}
