import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path/posix';
import { pathToFileURL } from 'node:url';
import GithubSlugger from 'github-slugger';
import { load } from 'js-yaml';
import MarkdownIt from 'markdown-it';

const parser = new MarkdownIt({ html: true });
const skillPath = /^(?:mobile-app\/)?\.(?:agents|grok)\/skills\/([^/]+)\/SKILL\.md$/;
// Ownership and upstream origins are documented in docs/agents/SKILLS.md.
const localSkills = new Set([
  'visual-plan', 'visual-recap', 'review-mobile-ui', 'suggest-ux-improvements',
  'domain-modeling', 'grilling', 'grill-with-docs',
]);
const normalize = (s) => s.replaceAll('\r\n', '\n');

export function checkLinks(files, read) {
  const errors = [];
  const targets = new Set(['.', ...files]);
  const headings = new Map();
  const links = [];
  const scripts = new Map(['.', 'api', 'mobile-app'].map((dir) =>
    [dir, JSON.parse(read(path.join(dir, 'package.json'))).scripts ?? {}]));
  for (const file of files) {
    for (let dir = path.dirname(file); dir !== '.'; dir = path.dirname(dir)) targets.add(dir);
    if (!/\.md$/i.test(file)) continue;
    const slugger = new GithubSlugger();
    const anchors = new Set();
    headings.set(file, anchors);
    const tokens = parser.parse(read(file), {});
    const project = file.split('/')[0];
    const manifests = scripts.has(project) ? [scripts.get(project)] : [...scripts.values()];
    for (const [i, token] of tokens.entries()) {
      const children = token.children ?? [];
      if (tokens[i - 1]?.type === 'heading_open') {
        const label = children.filter((c) => ['text', 'code_inline', 'image'].includes(c.type))
          .map((c) => c.content).join('');
        anchors.add(slugger.slug(label));
      }
      for (const child of children) {
        const href = child.attrGet('href') ?? child.attrGet('src');
        if (href && !/^(?:[a-z][\w+.-]*:|\/\/)/i.test(href)) links.push({ file, href });
      }
      // Vendor snippets and historical transcripts can describe other projects or past commands.
      if (/\/(?:skills|archive|testing-logs)\//.test(file)) continue;
      const snippets = token.type === 'fence' ? [token] : children.filter((c) => c.type === 'code_inline');
      for (const snippet of snippets) {
        for (const [, name, shorthand] of snippet.content.matchAll(/\bnpm (?:run(?:-script)? +([\w:.-]+)|(test|start))\b/g)) {
          const script = name ?? shorthand;
          if (!manifests.some((m) => Object.hasOwn(m, script))) errors.push(file + ': unknown npm script ' + script);
        }
      }
    }
  }
  for (const { file, href } of links) {
    try {
      const [raw, fragment] = href.split('#');
      const relative = decodeURIComponent(raw.split('?')[0]);
      const target = relative ? path.join(relative.startsWith('/') ? '.' : path.dirname(file), relative).replace(/\/$/, '') : file;
      if (!targets.has(target) || (fragment && headings.has(target) && !headings.get(target).has(decodeURIComponent(fragment)))) {
        errors.push(file + ': unresolved link ' + href);
      }
    } catch {
      errors.push(file + ': invalid URL encoding ' + href);
    }
  }
  return errors;
}

export function checkSkills(files, read) {
  const errors = [];
  const names = new Map();
  const targets = new Set(files);
  for (const file of files) {
    const match = file.match(skillPath);
    if (!match) continue;
    const content = normalize(read(file));
    if (match[1] === 'visual-plan' || match[1] === 'visual-recap') {
      const metadata = path.join(path.dirname(file), 'agent-native-skill.json');
      const installer = targets.has(metadata) && JSON.parse(read(metadata));
      if (installer.source !== 'agent-native' || installer.skillName !== match[1]) {
        errors.push(file + ': missing or mismatched Agent-Native installation record');
      }
    }
    const header = content.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
    try {
      const { name, description } = load(header?.[1] ?? '') ?? {};
      if (name !== match[1] || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || name.length > 64 ||
          typeof description !== 'string' || !description.trim() || description.length > 1024) {
        errors.push(file + ': invalid skill name, directory or description');
      }
      if (names.has(name) && names.get(name) !== content) errors.push(file + ': divergent duplicate skill ' + name);
      names.set(name, content);
    } catch (error) {
      errors.push(file + ': ' + error.message);
    }
    for (const [, resource] of content.matchAll(/`((?:\.\/|\.\.\/[\w-]+\/)?(?:references|scripts)\/[\w./-]+\.\w+)`/g)) {
      // The Expo router describes a reference owned by the sibling it selects.
      const owner = match[1] === 'expo-overview' && resource === 'references/native-ios.md'
        ? '../eas-app-stores' : '.';
      const target = path.join(path.dirname(file), owner, resource);
      if (!targets.has(target)) errors.push(file + ': missing skill resource ' + resource);
    }
  }
  // Check both directions so deletion of a mirror is visible too.
  const copies = new Set(files.filter((file) => /^\.(agents|grok)\/skills\/openspec(?:-[^/]+)?\//.test(file))
    .map((file) => file.replace('.grok/', '.agents/')));
  for (const source of copies) {
    const mirror = source.replace('.agents/', '.grok/');
    if (!targets.has(source) || !targets.has(mirror) || normalize(read(source)) !== normalize(read(mirror))) {
      errors.push(mirror + ': OpenSpec mirror differs');
    }
  }
  for (const root of ['', 'mobile-app/']) {
    const lock = root + 'skills-lock.json';
    if (!targets.has(lock)) {
      errors.push(lock + ': missing skill lockfile');
      continue;
    }
    const { skills } = JSON.parse(read(lock));
    for (const [name, entry] of Object.entries(skills)) {
      const file = root + '.agents/skills/' + name + '/SKILL.md';
      if (!root && localSkills.has(name)) errors.push(lock + ': locally maintained skill listed as external ' + name);
      if (!targets.has(file) || !entry?.source || !entry.sourceType || !entry.skillPath ||
          !/^[a-f0-9]{64}$/.test(entry.computedHash)) errors.push(lock + ': invalid provenance for ' + name);
    }
    for (const file of files.filter((f) => f.startsWith(root + '.agents/skills/') && skillPath.test(f))) {
      const name = file.match(skillPath)[1];
      const managedLocally = !root && (localSkills.has(name) || /^openspec(?:-|$)/.test(name));
      if (!Object.hasOwn(skills, name) && !managedLocally) {
        errors.push(file + ': missing skill provenance');
      }
    }
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const check = { links: checkLinks, skills: checkSkills }[process.argv[2]];
  if (!check) throw new Error('Expected links or skills');
  const paths = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
  }).split('\0').filter((file) => file && existsSync(file));
  const errors = check(paths, (file) => readFileSync(file, 'utf8'));
  for (const error of errors) console.error(error);
  if (errors.length) process.exitCode = 1;
  else console.log('Checked ' + paths.filter((f) => process.argv[2] === 'links' ? /\.md$/i.test(f) : skillPath.test(f)).length + ' files.');
}
