import type { Project } from '../../../shared/schema.ts';
import type { Field } from './Fields.tsx';

export type Tab = { id: string; title: string; about: string; parts: { key: string; title?: string; fields: Field[] }[] };

const label: Field = { key: 'label', label: 'Small label', half: true };

export const TABS: Tab[] = [
  {
    id: 'profile', title: 'Profile and résumé', about: 'Your name, contact details and résumé. These appear in several places.',
    parts: [{ key: 'profile', fields: [
      { key: 'name', label: 'Full name', half: true },
      { key: 'logo', label: 'Logo text', half: true },
      { key: 'role', label: 'What you do', half: true },
      { key: 'location', label: 'Location', half: true },
      { key: 'email', label: 'Public email', half: true },
      { key: 'phone', label: 'Phone', half: true },
      { key: 'showPhone', label: 'Show the phone number on the site', type: 'toggle' },
      { key: 'avatar', label: 'Small profile photo', type: 'media', hint: 'Square, at least 400 pixels wide.' },
      { key: 'resume', label: 'Résumé', type: 'pdf', hint: 'Visitors always download the published version from /resume.' },
    ] }],
  },
  {
    id: 'hero', title: 'Hero', about: 'The first screen of the site.',
    parts: [{ key: 'hero', fields: [
      { key: 'wordmark', label: 'Large name', half: true, hint: 'It resizes to fill the width. 5 to 10 letters look best.' },
      { key: 'symbol', label: 'Letter in the ring', half: true, hint: 'Leave empty to remove the ring.' },
      { key: 'intro', label: 'Introduction', type: 'area' },
      { key: 'ctaLabel', label: 'Contact link text', half: true },
      { key: 'portrait', label: 'Large portrait', type: 'media', hint: 'Upright, about 1200 by 1380 pixels. Its top edge sits behind the name.' },
    ] }],
  },
  {
    id: 'about', title: 'About', about: 'The introduction and up to two statistics.',
    parts: [
      { key: 'about', fields: [
        label,
        { key: 'headline', label: 'Headline', type: 'area', rows: 2 },
        { key: 'body', label: 'Text', type: 'area', rows: 5 },
        { key: 'stats', label: 'Statistics', type: 'list', title: 'label', noun: 'statistic', max: 2, hint: 'Use numbers you can stand behind.',
          blank: { value: 0, prefix: '', suffix: '', label: '' },
          fields: [
            { key: 'value', label: 'Number', type: 'number', half: true },
            { key: 'suffix', label: 'After it, such as + or %', half: true },
            { key: 'prefix', label: 'Before it', half: true },
            { key: 'label', label: 'What it counts', type: 'area', rows: 2 },
          ] },
        { key: 'feature', label: 'Picture in the middle', type: 'group', fields: [
          { key: 'title', label: 'Title', half: true },
          { key: 'caption', label: 'Caption', half: true },
          { key: 'media', label: 'Image or video', type: 'media' },
        ] },
      ] },
    ],
  },
  {
    id: 'skills', title: 'Skills', about: 'A skill links to a project when its name matches one of the project’s technologies.',
    parts: [{ key: 'skills', fields: [
      label,
      { key: 'heading', label: 'Heading', half: true },
      { key: 'items', label: 'Skills', type: 'list', title: 'name', noun: 'skill', blank: { name: '', note: '' }, fields: [
        { key: 'name', label: 'Name' },
        { key: 'note', label: 'What you use it for', type: 'area', rows: 2 },
      ] },
    ] }],
  },
  {
    id: 'services', title: 'Services', about: 'The list people can open one at a time.',
    parts: [{ key: 'services', fields: [
      label,
      { key: 'heading', label: 'Heading', half: true },
      { key: 'items', label: 'Services', type: 'list', title: 'title', noun: 'service', blank: { title: '', body: '' }, fields: [
        { key: 'title', label: 'Name' },
        { key: 'body', label: 'Description', type: 'area' },
      ] },
    ] }],
  },
  {
    id: 'experience', title: 'Experience and education', about: 'Newest first reads best.',
    parts: [{ key: 'experience', fields: [
      label,
      { key: 'heading', label: 'Heading', half: true },
      { key: 'items', label: 'Entries', type: 'list', title: 'title', noun: 'entry', blank: { kind: 'work', title: '', place: '', start: '', end: '', body: '' }, fields: [
        { key: 'title', label: 'Role or degree', half: true },
        { key: 'kind', label: 'Type', type: 'select', half: true, options: [{ value: 'work', label: 'Work' }, { value: 'education', label: 'Education' }] },
        { key: 'place', label: 'Company or school' },
        { key: 'start', label: 'From', half: true },
        { key: 'end', label: 'To', half: true },
        { key: 'body', label: 'Description', type: 'area' },
      ] },
    ] }],
  },
  {
    id: 'other', title: 'Work and Play', about: 'Texts for the project section and the ink section.',
    parts: [
      { key: 'work', title: 'Work', fields: [label, { key: 'heading', label: 'Large heading', half: true }, { key: 'button', label: 'Button', half: true }] },
      { key: 'play', title: 'Play', fields: [label, { key: 'word', label: 'Starting word', half: true }, { key: 'heading', label: 'Heading' }, { key: 'body', label: 'Text' }] },
    ],
  },
  {
    id: 'contact', title: 'Contact and social', about: 'The contact form and the links to your profiles.',
    parts: [
      { key: 'contact', title: 'Contact form', fields: [
        label,
        { key: 'heading', label: 'Large heading', half: true },
        { key: 'body', label: 'Text', type: 'area', rows: 2 },
        { key: 'budgets', label: 'Budget choices, one per line', type: 'lines' },
        { key: 'success', label: 'Message after sending', type: 'area', rows: 2 },
      ] },
      { key: '', title: 'Social links', fields: [
        { key: 'socials', label: 'Links', type: 'list', title: 'label', noun: 'link', blank: { label: '', url: 'https://' }, fields: [
          { key: 'label', label: 'Name', half: true },
          { key: 'url', label: 'Address', half: true },
        ] },
      ] },
    ],
  },
  {
    id: 'seo', title: 'Search and sharing', about: 'What search engines and link previews show.',
    parts: [{ key: 'seo', fields: [
      { key: 'title', label: 'Page title' },
      { key: 'description', label: 'Description', type: 'area', hint: 'Around 150 characters.' },
      { key: 'siteUrl', label: 'Site address', hint: 'Your domain, such as https://example.com. Used for the sitemap and shared links.' },
      { key: 'ogImage', label: 'Sharing image', type: 'media', hint: '1200 by 630 pixels. Without one, the portrait is used.' },
      { key: 'noindex', label: 'Hide the site from search engines', type: 'toggle' },
    ] }],
  },
  { id: 'layout', title: 'Layout and colour', about: 'Which sections show, in what order, and the accent colour.', parts: [{ key: 'theme', fields: [{ key: 'accent', label: 'Accent colour', type: 'color', half: true, hint: 'Pick one that black text is readable on.' }] }] },
];

export const PROJECT_FORM: { title: string; fields: Field[] }[] = [
  { title: 'Basics', fields: [
    { key: 'title', label: 'Title', half: true },
    { key: 'slug', label: 'Address', half: true, hint: 'The page lives at /work/this-text.' },
    { key: 'category', label: 'Category', half: true },
    { key: 'year', label: 'Year', half: true },
    { key: 'tagline', label: 'One-line summary', type: 'area', rows: 2 },
    { key: 'featured', label: 'Show on the home page', type: 'toggle' },
  ] },
  { title: 'Main images', fields: [
    { key: 'cover', label: 'Cover', type: 'media', hint: 'Used on project cards. About 1500 by 1300 pixels.' },
    { key: 'hoverImage', label: 'Second cover', type: 'media', hint: 'Flows in when someone points at the card. Images only.' },
    { key: 'hero', label: 'Image or video at the top of the project page', type: 'media', hint: 'Wide. Without one, the cover is used.' },
  ] },
  { title: 'Overview', fields: [
    { key: 'overviewHeading', label: 'Heading' },
    { key: 'overview', label: 'Text', type: 'area', rows: 7, hint: 'Leave an empty line between paragraphs.' },
    { key: 'client', label: 'Client', half: true },
    { key: 'industry', label: 'Industry', half: true },
    { key: 'role', label: 'Your role' },
    { key: 'deliverables', label: 'Delivered, one per line', type: 'lines', half: true },
    { key: 'technologies', label: 'Technologies, one per line', type: 'lines', half: true },
    { key: 'objectives', label: 'Objectives, one per line', type: 'lines' },
  ] },
  { title: 'Story', fields: [
    { key: 'insight', label: 'Key insight', type: 'group', fields: [{ key: 'heading', label: 'Heading' }, { key: 'body', label: 'Text', type: 'area', rows: 4 }] },
    { key: 'process', label: 'Process', type: 'list', title: 'title', noun: 'step', blank: { title: '', body: '', media: null }, fields: [
      { key: 'title', label: 'Step' }, { key: 'body', label: 'Text', type: 'area', rows: 4 }, { key: 'media', label: 'Image or video', type: 'media' },
    ] },
    { key: 'outcome', label: 'Outcome', type: 'group', fields: [{ key: 'heading', label: 'Heading' }, { key: 'body', label: 'Text', type: 'area', rows: 4 }] },
  ] },
  { title: 'Gallery', fields: [
    { key: 'gallery', label: 'Images and videos', type: 'list', title: 'caption', noun: 'image or video', blank: { media: null, caption: '', size: 'half' }, hint: 'The first row sits under the overview. The rest follow the process.', fields: [
      { key: 'media', label: 'File', type: 'media' },
      { key: 'caption', label: 'Caption', half: true },
      { key: 'size', label: 'Width', type: 'select', half: true, options: [{ value: 'half', label: 'Half' }, { value: 'full', label: 'Full' }] },
    ] },
  ] },
  { title: 'Links, credits and search', fields: [
    { key: 'liveUrl', label: 'Live website', half: true },
    { key: 'githubUrl', label: 'GitHub', half: true },
    { key: 'credits', label: 'Credits', type: 'list', title: 'label', noun: 'credit', blank: { label: '', value: '' }, fields: [{ key: 'label', label: 'Role', half: true }, { key: 'value', label: 'Name', half: true }] },
    { key: 'seoTitle', label: 'Search title', hint: 'Without one, the project title is used.' },
    { key: 'seoDescription', label: 'Search description', type: 'area', rows: 2 },
  ] },
];

export const BLANK_PROJECT: Project = {
  title: '', slug: '', category: '', year: String(new Date().getFullYear()), tagline: '', featured: true, cover: null, hoverImage: null, hero: null,
  overviewHeading: '', overview: '', client: '', industry: '', role: '', deliverables: [], technologies: [], objectives: [],
  insight: { heading: '', body: '' }, process: [], gallery: [], outcome: { heading: '', body: '' }, credits: [], liveUrl: '', githubUrl: '', seoTitle: '', seoDescription: '',
};
