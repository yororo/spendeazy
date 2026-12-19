import assert from 'node:assert/strict';
import test from 'node:test';
import { checkLinks, checkSkills } from './ci/verify-docs.mjs';

function run(check, files) {
  return check(Object.keys(files), (file) => files[file]);
}

const packages = {
  'package.json': '{}',
  'api/package.json': '{"scripts":{"build":"tsc","test":"jest"}}',
  'mobile-app/package.json': '{"scripts":{"android":"expo"}}',
};

test('links resolve reference definitions, image queries, duplicate headings and encoded filenames', () => {
  assert.deepEqual(run(checkLinks, {
    ...packages,
    'api/README.md': '[See][ref]\n\n[ref]: ../A%20B.md#how-to-1\n\n![UI](ui.png?theme=dark)\n\n`npm run build` and `npm test`\n\n```md\n[example](absent)\n```',
    'api/ui.png': '',
    'A B.md': '# How *to*\n\n## How to',
  }), []);
});

test('broken paths, fragments and wrong-project scripts fail with their source', () => {
  const errors = run(checkLinks, {
    ...packages,
    'api/README.md': '[moved](../old.md) [missing](#missing) `npm run android`',
  });
  assert.equal(errors.length, 3);
  for (const target of ['old.md', '#missing', 'android']) {
    assert.ok(errors.some((line) => line.includes('api/README.md') && line.includes(target)));
  }
});

const locks = {
  'skills-lock.json': '{"skills":{}}',
  'mobile-app/skills-lock.json': '{"skills":{}}',
};
const skill = '---\nname: openspec\ndescription: Use for OpenSpec.\n---\n';

test('OpenSpec mirrors include supporting references and tolerate Windows line endings', () => {
  const files = {
    ...locks,
    '.agents/skills/openspec/SKILL.md': skill,
    '.grok/skills/openspec/SKILL.md': skill.replaceAll('\n', '\r\n'),
    '.agents/skills/openspec/references/info.md': 'same',
    '.grok/skills/openspec/references/info.md': 'same',
  };
  assert.deepEqual(run(checkSkills, files), []);
  delete files['.grok/skills/openspec/references/info.md'];
  assert.match(run(checkSkills, files).join(), /mirror differs/);
  files['.grok/skills/openspec/SKILL.md'] += 'changed';
  assert.match(run(checkSkills, files).join(), /divergent duplicate/);
});

test('missing resources, bad metadata and incomplete provenance fail', () => {
  const errors = run(checkSkills, {
    ...locks,
    'skills-lock.json': '{"skills":{"broken":{"source":"someone"}}}',
    '.agents/skills/broken/SKILL.md': skill + '`scripts/missing.py`',
    '.agents/skills/unknown/SKILL.md': '---\nname: [bad\n---',
  });
  assert.ok(errors.some((e) => e.includes('missing.py')));
  assert.ok(errors.some((e) => e.includes('invalid skill name')));
  assert.ok(errors.some((e) => e.includes('invalid provenance')));
  assert.ok(errors.some((e) => e.includes('missing skill provenance')));
});
