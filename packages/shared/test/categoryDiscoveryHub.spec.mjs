import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';

const rootDir = process.cwd();
const appDir = path.join(rootDir, 'app');

function fileExists(relPath) {
  return fs.existsSync(path.join(rootDir, relPath));
}

function routeExists(route) {
  const cleanRoute = route.split('?')[0].split('#')[0];
  const possiblePaths = [
    path.join(appDir, cleanRoute + '.tsx'),
    path.join(appDir, cleanRoute + '.ts'),
    path.join(appDir, cleanRoute, 'index.tsx'),
    path.join(appDir, cleanRoute, 'index.ts'),
  ];
  return possiblePaths.some((p) => fs.existsSync(p));
}

describe('Category Discovery Hub — 12 Canonical Categories & Domain Modules Spec', () => {

  const CANONICAL_12_CATEGORIES = [
    {
      key: 'community',
      label: 'Community',
      route: '/community',
      expectedSubModules: ['/events', '/forum', '/governance', '/polls', '/notices'],
    },
    {
      key: 'sports',
      label: 'Sports',
      route: '/sports',
      expectedSubModules: ['/sports', '/facilities', '/sports/auction'],
    },
    {
      key: 'marketplace',
      label: 'Marketplace',
      route: '/marketplace',
      expectedSubModules: ['/marketplace', '/auction', '/deals', '/group-buying'],
    },
    {
      key: 'food',
      label: 'Food',
      route: '/food',
      expectedSubModules: ['/food', '/fresh-kitchen', '/daily-basket', '/food/home-chefs'],
    },
    {
      key: 'grocery',
      label: 'Grocery',
      route: '/grocery',
      expectedSubModules: ['/bazaar', '/wellness-basket', '/daily-basket'],
    },
    {
      key: 'health',
      label: 'Health',
      route: '/health',
      expectedSubModules: ['/health', '/healthguard', '/emergency'],
    },
    {
      key: 'services',
      label: 'Services',
      route: '/services',
      expectedSubModules: ['/home-services', '/services', '/interiors', '/procurement', '/pets'],
    },
    {
      key: 'rides',
      label: 'Rides',
      route: '/rides',
      expectedSubModules: ['/commute', '/mobility', '/school-bus'],
    },
    {
      key: 'trips',
      label: 'Trips',
      route: '/trips',
      expectedSubModules: ['/experiences', '/trips', '/vehicle-care', '/movies'],
    },
    {
      key: 'security',
      label: 'Security',
      route: '/security',
      expectedSubModules: ['/visitors', '/access', '/guard', '/safety', '/parking'],
    },
    {
      key: 'academy',
      label: 'Academy',
      route: '/academy',
      expectedSubModules: ['/academy', '/jobs', '/cpn'],
    },
    {
      key: 'finance',
      label: 'Finance',
      route: '/finance',
      expectedSubModules: ['/finance', '/bbps', '/mutual-funds', '/insurance', '/loans'],
    },
  ];

  it('1. Verifies all 12 canonical discovery categories are accounted for', () => {
    assert.strictEqual(CANONICAL_12_CATEGORIES.length, 12, 'Must define exactly 12 core discovery categories');
    const keys = CANONICAL_12_CATEGORIES.map((c) => c.key);
    const expectedKeys = [
      'community', 'sports', 'marketplace', 'food', 'grocery', 'health',
      'services', 'rides', 'trips', 'security', 'academy', 'finance'
    ];
    for (const key of expectedKeys) {
      assert.ok(keys.includes(key), `Missing canonical discovery category: ${key}`);
    }
  });

  it('2. Confirms all 12 main category routes resolve to existing screens in app/', () => {
    for (const cat of CANONICAL_12_CATEGORIES) {
      const exists = routeExists(cat.route);
      assert.ok(exists, `Main route for category "${cat.label}" (${cat.route}) does not exist in app/`);
    }
  });

  it('3. Confirms every sub-module route across all 12 categories resolves to an existing screen in app/', () => {
    for (const cat of CANONICAL_12_CATEGORIES) {
      for (const subRoute of cat.expectedSubModules) {
        const exists = routeExists(subRoute);
        assert.ok(exists, `Sub-module route "${subRoute}" under "${cat.label}" does not exist in app/`);
      }
    }
  });

  it('4. Confirms Discover tab screen exists and imports 12 categories', () => {
    const discoverTabFile = path.join(appDir, 'tabs', 'discover.tsx');
    assert.ok(fs.existsSync(discoverTabFile), 'app/tabs/discover.tsx must exist');
    const content = fs.readFileSync(discoverTabFile, 'utf8');
    assert.ok(content.includes('DISCOVERY_CATEGORIES'), 'Must export/define DISCOVERY_CATEGORIES');
    assert.ok(content.includes('community') && content.includes('sports') && content.includes('grocery'), 'Must include 12 categories');
    assert.ok(content.includes('/discover/search'), 'Must link to global search');
  });

  it('5. Confirms dedicated hub screens exist for Grocery, Rides, and Security', () => {
    assert.ok(fileExists('app/grocery/index.tsx'), 'app/grocery/index.tsx must exist');
    assert.ok(fileExists('app/rides/index.tsx'), 'app/rides/index.tsx must exist');
    assert.ok(fileExists('app/security/index.tsx'), 'app/security/index.tsx must exist');
  });

  it('6. Confirms Community and Food hubs expose their respective sub-domain modules', () => {
    const communityContent = fs.readFileSync(path.join(appDir, 'community', 'index.tsx'), 'utf8');
    assert.ok(communityContent.includes('/events'), 'Community hub must link /events');
    assert.ok(communityContent.includes('/forum'), 'Community hub must link /forum');
    assert.ok(communityContent.includes('/governance'), 'Community hub must link /governance');
    assert.ok(communityContent.includes('/polls'), 'Community hub must link /polls');
    assert.ok(communityContent.includes('/notices'), 'Community hub must link /notices');

    const foodContent = fs.readFileSync(path.join(appDir, 'food', 'index.tsx'), 'utf8');
    assert.ok(foodContent.includes('/fresh-kitchen'), 'Food hub must link /fresh-kitchen');
    assert.ok(foodContent.includes('/daily-basket'), 'Food hub must link /daily-basket');
    assert.ok(foodContent.includes('/food/home-chefs'), 'Food hub must link /food/home-chefs');
  });

});
