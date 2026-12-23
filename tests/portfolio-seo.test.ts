import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import robots from '../app/robots.ts';
import sitemap from '../app/sitemap.ts';
import { artist } from '../components/portfolio/profile.ts';
import { workPath, works } from '../components/portfolio/works.ts';
import { home, jsonLd, pageInfo, pageMetadata, structuredData } from '../lib/portfolio-seo.ts';

const pages = [undefined, ...works];

test('the sitemap lists the home and nine stable project URLs, never labs or alternate hosts', () => {
  assert.equal(home, 'https://www.enicolasnavarro.com/');
  assert.equal(robots().sitemap, home + 'sitemap.xml');
  assert.deepEqual(robots().rules, { userAgent: '*', allow: '/' });
  const slugs = [
    'usavionix', 'kinetic-rush', 'destino-frutal', 'basement-studio', 'vercel-ship-2025',
    'until', 'daylight-dc-1', 'nextjs-conf', 'b-view',
  ];
  assert.deepEqual(works.map(workPath).sort(), slugs.map(slug => '/work/' + slug).sort());
  const paths = sitemap();
  assert.deepEqual(paths.map(entry => entry.url), pages.map(work => pageInfo(work).url));
  for (const entry of paths) {
    assert.equal(entry.images?.length, 1);
    const image = new URL(entry.images![0]);
    assert.equal(image.origin + '/', home);
    assert.ok(existsSync('public' + image.pathname), image.pathname);
  }
});

test('each page has a unique search snippet and a matching social card and canonical', () => {
  const titles = new Set<string>(), descriptions = new Set<string>(), cards = new Set<string>();
  for (const work of pages) {
    const meta = pageMetadata(work);
    const { title, description, image, url } = pageInfo(work);
    assert.ok(title.includes(artist.name) && (!work || title.includes(work.name)));
    assert.ok(description.includes(artist.name));
    assert.equal(meta.title, title);
    assert.equal(meta.description, description);
    assert.equal(meta.alternates?.canonical, url);
    assert.equal(meta.openGraph?.url, url);
    assert.deepEqual(meta.openGraph?.images, [image]);
    assert.deepEqual(meta.twitter?.images, [image]);
    assert.equal(image.url, home + 'share/' + (work?.slug ?? 'portfolio') + '.jpg');
    assert.deepEqual([image.width, image.height], [1200, 630]);
    assert.ok(image.alt);
    titles.add(title);
    descriptions.add(description);
    cards.add(image.url);
  }
  for (const values of [titles, descriptions, cards]) assert.equal(values.size, pages.length);
});

test('the homepage and every project identify the same X account and public profiles', () => {
  assert.equal(artist.x, 'https://x.com/_Nico_brc_');
  assert.equal(artist.xHandle, '@_Nico_brc_');
  for (const work of pages) {
    const { twitter } = pageMetadata(work);
    assert.equal(twitter?.site, artist.xHandle);
    assert.equal(twitter?.creator, artist.xHandle);
    const person = structuredData(work)['@graph'].find(node => node['@type'] === 'Person');
    assert.ok(person && 'sameAs' in person);
    assert.deepEqual(person.sameAs, [artist.linkedin, artist.artstation, artist.x]);
  }
});

test('index public pages in production, not Vercel previews', () => {
  const previous = process.env.VERCEL_ENV;
  try {
    for (const env of ['preview', 'production']) {
      process.env.VERCEL_ENV = env;
      for (const work of pages) {
        const meta = pageMetadata(work);
        const rules = meta.robots;
        assert.ok(rules && typeof rules !== 'string');
        assert.equal(rules.index, env === 'production');
        assert.equal(rules.follow, env === 'production');
        assert.equal(meta.alternates?.canonical, pageInfo(work).url);
      }
    }
  } finally {
    if (previous === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = previous;
  }
});

test('linked data connects public projects to the artist as contributor, not sole author', () => {
  const [site, person, profile] = JSON.parse(jsonLd(structuredData()))['@graph'];
  assert.equal(site['@type'], 'WebSite');
  assert.equal(person.name, artist.name);
  assert.equal(profile['@type'], 'ProfilePage');
  assert.equal(profile.mainEntity['@id'], person['@id']);
  assert.equal(profile.mentions.numberOfItems, works.length);
  for (const [index, work] of works.entries()) {
    const entry = profile.mentions.itemListElement[index];
    const page = JSON.parse(jsonLd(structuredData(work)))['@graph'][2];
    assert.equal(entry.url, pageInfo(work).url);
    assert.equal(entry.position, index + 1);
    assert.equal(page.url, entry.url);
    assert.equal(page.mainEntity['@type'], 'CreativeWork');
    assert.equal(page.mainEntity.name, work.name);
    assert.equal(page.mainEntity.contributor['@id'], person['@id']);
    assert.equal(page.mainEntity.author, undefined);
    assert.deepEqual(page.breadcrumb.itemListElement.map((item: { item: string }) => item.item), [home, page.url]);
  }
  const data = { caption: '</script> <b> & "title"' };
  assert.ok(!jsonLd(data).includes('<'));
  assert.deepEqual(JSON.parse(jsonLd(data)), data);
});

test('the public client pages use the approved stills, not private cuts or process studies', () => {
  for (const work of works) {
    if (work.id === 'kinetic' || work.id === 'frutal') continue;
    assert.deepEqual(work.studies.map(study => study.kind), ['still'], work.name);
    assert.doesNotMatch(JSON.stringify(work), /\.(mp4|webm|bin)\b|\/lab\//);
  }
});
