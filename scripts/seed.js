'use strict';

/**
 * Seeds the Strapi API with the content in seed-data.json.
 *
 * Usage:
 *   STRAPI_URL=https://your-app.herokuapp.com STRAPI_TOKEN=<full-access-api-token> node scripts/seed.js
 *
 * PowerShell:
 *   $env:STRAPI_URL="https://your-app.herokuapp.com"; $env:STRAPI_TOKEN="<token>"; npm run seed
 *
 * Idempotent: entries that already exist (matched on the fields listed below)
 * are skipped, so it is safe to run repeatedly.
 */

const data = require('./seed-data.json');

const STRAPI_URL = (process.env.STRAPI_URL || 'http://localhost:1337').replace(/\/+$/, '');
const TOKEN = process.env.STRAPI_TOKEN;

if (!TOKEN) {
  console.error('STRAPI_TOKEN is required. Create one in the admin: Settings → API Tokens → Create (type: Full access).');
  process.exit(1);
}

async function api(pathname, options = {}) {
  const res = await fetch(`${STRAPI_URL}${pathname}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${TOKEN}`,
      ...options.headers,
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`${options.method || 'GET'} ${pathname} → ${res.status}: ${JSON.stringify(body.error || body)}`);
  }
  return body;
}

async function exists(plural, entry, uniqueFields) {
  const params = new URLSearchParams();
  for (const field of uniqueFields) {
    params.set(`filters[${field}][$eq]`, entry[field]);
  }
  const body = await api(`/api/${plural}?${params}`);
  return Array.isArray(body.data) && body.data.length > 0;
}

async function seedCollection(plural, entries, uniqueFields) {
  console.log(`\n── ${plural} ──`);
  for (const entry of entries) {
    const label = uniqueFields.map((f) => entry[f]).join(' / ');
    if (await exists(plural, entry, uniqueFields)) {
      console.log(`  skipped (exists): ${label}`);
      continue;
    }
    await api(`/api/${plural}?status=published`, {
      method: 'POST',
      body: JSON.stringify({ data: entry }),
    });
    console.log(`  created: ${label}`);
  }
}

(async () => {
  console.log(`Seeding ${STRAPI_URL} ...`);
  await seedCollection('profiles', data.profiles, ['fullName']);
  await seedCollection('experiences', data.experiences, ['company', 'position']);
  await seedCollection('skills', data.skills, ['name']);
  await seedCollection('educations', data.educations, ['institution', 'degree']);
  await seedCollection('projects', data.projects, ['name']);
  console.log('\nDone. Entries were created as published.');
})().catch((err) => {
  console.error(`\nSeed failed: ${err.message}`);
  process.exit(1);
});
