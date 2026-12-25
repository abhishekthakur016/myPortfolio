import { Schema, model, type InferSchemaType } from 'mongoose';

/** Draft and published copies live side by side, so saving never changes the live site. */
const siteDoc = new Schema(
  {
    key: { type: String, unique: true, default: 'site' },
    draft: { type: Schema.Types.Mixed, required: true },
    published: { type: Schema.Types.Mixed, required: true },
    publishedAt: Date,
    notifyEmail: { type: String, default: '' },
  },
  { timestamps: true, minimize: false },
);

const projectDoc = new Schema(
  {
    order: { type: Number, default: 0, index: true },
    draft: { type: Schema.Types.Mixed, required: true },
    published: { type: Schema.Types.Mixed, default: null },
    publishedAt: Date,
  },
  { timestamps: true, minimize: false },
);

const messageDoc = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: String,
    subject: String,
    budget: String,
    message: { type: String, required: true },
    read: { type: Boolean, default: false, index: true },
    archived: { type: Boolean, default: false, index: true },
    notified: { type: Boolean, default: false },
    replies: [{ body: String, sentAt: { type: Date, default: Date.now }, _id: false }],
  },
  { timestamps: true },
);

const mediaDoc = new Schema(
  {
    url: { type: String, required: true },
    thumb: String,
    type: { type: String, enum: ['image', 'video', 'pdf'], required: true },
    name: String,
    size: Number,
    width: Number,
    height: Number,
    files: [String],
  },
  { timestamps: true },
);

const userDoc = new Schema(
  { email: { type: String, unique: true, lowercase: true, trim: true, required: true }, passwordHash: { type: String, required: true } },
  { timestamps: true },
);

const sessionDoc = new Schema({
  tokenHash: { type: String, unique: true, required: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});

export const SiteModel = model('Site', siteDoc);
export const ProjectModel = model('Project', projectDoc);
export const MessageModel = model('Message', messageDoc);
export const MediaModel = model('Media', mediaDoc);
export const UserModel = model('User', userDoc);
export const SessionModel = model('Session', sessionDoc);
export type MessageRow = InferSchemaType<typeof messageDoc>;
