// Keeps the AI guide (docs/llms-full.txt) in step with the source.
//
// Usage: node test/llms.mjs
//
// All data is read live from src/styles, never from dist. Checks:
//   1. coverage: every public mixin, function and variable is in the guide or in llms-allowlist.json with a reason
//   2. phantoms: every mixin or function the guide presents exists, apart from the names it lists as wrong
//   3. examples: scss blocks compile without warnings; each rule of a "// Raises an error" block fails to compile
//   4. classes: every class in an html block exists and works with the other classes of its element
//   5. configuration: every variable in with() and in the configuration section is a !default variable
//   6. version: the version line matches package.json
//   7. size: every "KB gzipped" here and in README.md is the measured index entry, compressed, gzip level 9, in
//      decimal KB with one decimal, as landing/src/lib/wovenui-core.ts prints it
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';
import * as sass from 'sass';
import {
    BUILD_FILE,
    CORE_DIR,
    INDEX_FILE,
    STYLES_DIR,
    TEST_DIR,
    compileFile,
} from './helpers.mjs';
import { buildSassdocData } from '../scripts/sassdoc-json.mjs';

const GUIDE = 'docs/llms-full.txt';
const ALLOWLIST = 'test/llms-allowlist.json';

const ENTRIES = {
    '@wovenui/core': 'index.scss',
    '@wovenui/core/scss': 'index.scss',
    '@wovenui/core/mixins': 'mixins/index.scss',
};

// Functions of CSS itself: the guide may write them, core does not define them
const CSS_FUNCTIONS = new Set(
    (
        'calc clamp min max var url minmax repeat rgb rgba hsl hwb lab lch oklab oklch color-mix light-dark ' +
        'cubic-bezier steps linear is not where hue-rotate brightness invert'
    ).split(' ')
);
// Sass modules with functions the guide calls through their namespace
const SASS_MODULES = new Set(['color', 'list', 'map', 'math', 'meta']);

const guide = fs.readFileSync(path.join(CORE_DIR, GUIDE), 'utf8');
const lines = guide.split('\n');
const allowlist = JSON.parse(
    fs.readFileSync(path.join(CORE_DIR, ALLOWLIST), 'utf8')
);
const { version } = JSON.parse(
    fs.readFileSync(path.join(CORE_DIR, 'package.json'), 'utf8')
);
const failures = [];
const fail = (check, line, text) =>
    failures.push(`${check}  ${line ? `${GUIDE}:${line}  ` : ''}${text}`);

// Text of the section under a heading, up to the next heading of the same or a higher level
function section(heading) {
    const level = heading.match(/^#+/)[0].length;
    const start = lines.indexOf(heading);
    if (start < 0) {
        fail('guide', 0, `heading not found: ${heading}`);
        return [];
    }
    const end = lines.findIndex(
        (line, i) =>
            i > start && new RegExp(`^#{1,${level}} `).test(line) && !inFence[i]
    );
    return lines
        .slice(start, end < 0 ? undefined : end)
        .map((text, i) => ({ text, line: start + i + 1 }));
}

// Fenced blocks; line is the line of the first content line
const blocks = [];
const inFence = [];
let open = null;
lines.forEach((text, i) => {
    const fence = text.match(/^```(\w*)$/);
    inFence[i] = open !== null || Boolean(fence);
    if (fence && open) {
        blocks.push(open);
        open = null;
    } else if (fence) {
        open = { lang: fence[1], line: i + 2, text: '' };
    } else if (open) {
        open.text += `${text}\n`;
    }
});

const spans = (text) =>
    [...text.matchAll(/(`+)(.+?)\1/g)].map((match) => match[2]);

// Wrong names: the Wrong column of the anti-hallucination table and the "Not public" lists
const wrongText = [];
const rightLines = lines.map((text, i) => {
    if (inFence[i]) {
        return text;
    }
    return text.replace(/Not public\b[^]*?(?:\.(?= |$)|$)/g, (list) => {
        wrongText.push(list);
        return '';
    });
});
for (const { text, line } of section('## Anti-Hallucination Table')) {
    const cells = text.split(/(?<!\\)\|/);
    if (cells.length > 4) {
        wrongText.push(cells[1]);
        rightLines[line - 1] = cells.slice(2, 3).join(' ');
    }
}
// The name a code span leads with: a call, a class or a bare name
const CALL = /(?<![\w$.-]|--)([a-zA-Z][\w-]*)\(/g;
const wrong = new Set();
for (const span of wrongText.flatMap(spans)) {
    for (const match of span.matchAll(CALL)) {
        wrong.add(match[1]);
    }
    if (/^\$?[a-z][\w-]*$/.test(span)) {
        wrong.add(span);
    }
}

// Live data
const items = (await buildSassdocData()).filter(
    (item) => item.access === 'public'
);
const names = (type) =>
    new Set(
        items
            .filter((item) => item.context.type === type)
            .map((item) => item.context.name)
    );
const mixins = names('mixin');
const functions = names('function');
const variables = names('variable');
const configurable = new Set(
    items
        .filter(
            (item) =>
                item.context.type === 'variable' &&
                item.context.scope === 'default'
        )
        .map((item) => item.context.name)
);

const referenceLines = section('## Complete Mixin Reference').filter(
    ({ line }) => !inFence[line - 1]
);

function checkCoverage() {
    // Text that counts: code outside the wrong lists
    const code = [
        ...rightLines.flatMap((text, i) => (inFence[i] ? [] : spans(text))),
        ...blocks.map((block) => block.text),
    ].join('\n');
    // Mixins and functions must lead a code span of the reference: `name`, `name(...)`
    const leads = new Set(
        referenceLines
            .flatMap(({ line }) => spans(rightLines[line - 1]))
            .map((span) => span.match(/^([a-z][\w-]*)(?=\(|$)/)?.[1])
    );
    const missing = [
        ...[...mixins, ...functions].filter((name) => !leads.has(name)),
        ...[...variables]
            .filter((name) => !new RegExp(`\\$${name}(?![\\w-])`).test(code))
            .map((name) => `$${name}`),
    ];
    for (const name of missing) {
        if (!allowlist[name]) {
            fail('coverage', 0, `${name} is public and not in the guide`);
        }
    }
    for (const [name, reason] of Object.entries(allowlist)) {
        if (!missing.includes(name)) {
            fail(
                'coverage',
                0,
                `${ALLOWLIST}: ${name} is in the guide or not public; remove the entry`
            );
        }
        if (typeof reason !== 'string' || reason.trim() === '') {
            fail('coverage', 0, `${ALLOWLIST}: ${name} has no reason`);
        }
    }
}

// The comma-separated arguments of a call whose ( ends before start
function argumentsAt(text, start) {
    const found = [''];
    let depth = 0;
    for (const char of text.slice(start)) {
        depth += char === '(' ? 1 : char === ')' ? -1 : 0;
        if (depth < 0) {
            break;
        }
        if (char === ',' && depth === 0) {
            found.push('');
        } else {
            found[found.length - 1] += char;
        }
    }
    return found.map((item) => item.trim());
}

function checkPhantoms() {
    const known = (name) =>
        mixins.has(name) || functions.has(name) || wrong.has(name);
    const check = (text, line) => {
        for (const match of text.matchAll(CALL)) {
            const name = match[1];
            if (!known(name) && !CSS_FUNCTIONS.has(name) && name !== 'with') {
                fail('phantom', line, `${name}() does not exist`);
            }
        }
        // module.name(: a Sass module or the package namespace
        for (const [, space, name] of text.matchAll(
            /(?<![\w-])([a-z]+)\.([a-z][\w-]*)\(/g
        )) {
            if (!SASS_MODULES.has(space) && !known(name)) {
                fail('phantom', line, `${space}.${name}() does not exist`);
            }
        }
        // Bare names in apply(...), split at its own commas
        for (const { index } of text.matchAll(/(?<![\w-])apply\(/g)) {
            for (const item of argumentsAt(text, index + 'apply('.length)) {
                const name = item.match(/^([a-z][\w-]*)(?= |$)/)?.[1];
                if (name && !known(name)) {
                    fail('phantom', line, `apply(${name}): no such mixin`);
                }
            }
        }
        for (const [, name] of text.matchAll(
            /@include (?:[a-z]+\.)?([a-z][\w-]*)/g
        )) {
            if (!mixins.has(name)) {
                fail('phantom', line, `@include ${name}: no such mixin`);
            }
        }
    };
    lines.forEach((text, i) => {
        if (inFence[i]) {
            check(text.replace(/\/\/.*$/, ''), i + 1);
        } else {
            spans(rightLines[i]).forEach((span) => check(span, i + 1));
        }
    });
    // Bare names in the lists of the reference: a line or label followed by `a`, `b` (note), `c`
    const list =
        /(?:^(?:- )?|^(?:- )?[^`:]+: |Shortcuts: )((?:`[a-z][a-z0-9-]*`(?: \([^)]*\))?(?:, | and |(?=$|[.:;])))+)/g;
    for (const { text, line } of referenceLines) {
        if (text.startsWith('Values:')) {
            continue;
        }
        for (const [, run] of text.matchAll(list)) {
            for (const name of spans(run.replace(/ \([^)]*\)/g, ''))) {
                if (!known(name)) {
                    fail('phantom', line, `${name} is not a mixin`);
                }
            }
        }
    }
}

// Files of a block: a "// path/name.scss" comment starts a file
function blockFiles(text) {
    const files = [];
    for (const line of text.split('\n')) {
        const name = line.match(/^\/\/ (?:[\w-]+\/)*([\w.-]+\.scss)\b/)?.[1];
        if (name) {
            files.push({ name, text: '' });
        } else {
            files.length || files.push({ name: 'example.scss', text: '' });
            files.at(-1).text += `${line}\n`;
        }
    }
    return files.filter((file) => file.text.trim());
}

// Returns { error, warning }: what compiling raised, or null
function compileExample(text, files) {
    const source = /@(?:use|forward) "(?!sass:)/.test(text)
        ? text
        : `@use "@wovenui/core/mixins" as *;\n${text}`;
    const importer = {
        findFileUrl: (url) =>
            ENTRIES[url]
                ? pathToFileURL(path.join(STYLES_DIR, ENTRIES[url]))
                : null,
    };
    const virtual = {
        canonicalize(url) {
            const name = url.replace(/^.*[/:]/, '');
            const file = files.find((f) => f.name === `_${name}.scss`);
            return file ? new URL(`guide:${name}`) : null;
        },
        load: (url) => ({
            contents: files.find((f) => f.name === `_${url.pathname}.scss`)
                .text,
            syntax: 'scss',
        }),
    };
    let warning = null;
    try {
        sass.compileString(source, {
            importers: [importer, virtual],
            url: pathToFileURL(path.join(TEST_DIR, 'guide.scss')),
            importer: { canonicalize: () => null, load: () => null },
            logger: {
                warn(message) {
                    warning ??= `warning: ${message}`;
                },
                debug() {},
            },
        });
    } catch (error) {
        return { error: error.sassMessage ?? error.message, warning };
    }
    return { error: null, warning };
}

// Top-level rules of a block, so each one compiles alone
function rules(text) {
    const result = [];
    let depth = 0;
    let rule = '';
    for (const char of text.replace(/^\/\/.*$/gm, '')) {
        rule += char;
        depth += char === '{' ? 1 : char === '}' ? -1 : 0;
        if (char === '}' && depth === 0) {
            result.push(rule.trim());
            rule = '';
        }
    }
    return result;
}

function checkExamples() {
    for (const block of blocks.filter((b) => b.lang === 'scss')) {
        if (/^\s*\/\/ Raises an error/.test(block.text)) {
            const failing = rules(block.text);
            if (failing.length === 0) {
                fail('example', block.line, 'no rules in an error block');
            }
            for (const rule of failing) {
                const { error } = compileExample(rule, []);
                if (!error) {
                    fail(
                        'example',
                        block.line,
                        `compiles, but the guide says it raises an error: ${rule}`
                    );
                } else if (/Can't find stylesheet/.test(error)) {
                    fail('example', block.line, error);
                }
            }
            continue;
        }
        const files = blockFiles(block.text);
        for (const file of files) {
            const { error, warning } = compileExample(file.text, files);
            if (error || warning) {
                fail('example', block.line, (error ?? warning).split('\n')[0]);
            }
        }
    }
}

// Class name to the class sets of the compound selectors that hold it, from a fresh compile of every class
function classCompounds() {
    const compounds = new Map();
    const { css } = compileFile(BUILD_FILE);
    for (const [, prelude] of css.matchAll(/([^{};]+)\{/g)) {
        if (prelude.trim().startsWith('@')) {
            continue;
        }
        // :where() and :is() keep their classes in the compound; an escape (\@) is one character of the name
        for (const compound of prelude
            .replace(/\/\*[^]*?\*\//g, '')
            .split(/[\s,>+~]+/)) {
            const set = [...compound.matchAll(/\.((?:\\.|[\w-])+)/g)].map(
                (match) => match[1].replace(/\\(.)/g, '$1')
            );
            for (const name of set) {
                if (!compounds.has(name)) {
                    compounds.set(name, []);
                }
                compounds.get(name).push(set);
            }
        }
    }
    return compounds;
}

function checkClasses() {
    const compounds = classCompounds();
    for (const block of blocks.filter((b) => b.lang === 'html')) {
        block.text.split('\n').forEach((text, i) => {
            for (const [, value] of text.matchAll(/\bclass="([^"]*)"/g)) {
                const classes = value.split(/\s+/).filter(Boolean);
                for (const name of classes) {
                    const sets = compounds.get(name);
                    if (!sets) {
                        fail(
                            'class',
                            block.line + i,
                            `.${name} does not exist`
                        );
                    } else if (
                        !sets.some((set) =>
                            set.every((other) => classes.includes(other))
                        )
                    ) {
                        fail(
                            'class',
                            block.line + i,
                            `.${name} has no effect in class="${value}"; it needs .${sets[0].join('.')}`
                        );
                    }
                }
            }
        });
    }
}

// Keys of a with ( ... ) list: the variables at its own depth
function withVariables(text) {
    const found = [];
    for (const match of text.matchAll(/\bwith\s*\(/g)) {
        let depth = 1;
        const start = match.index + match[0].length;
        for (let i = start; i < text.length && depth > 0; i++) {
            if (text[i] === '(') {
                depth++;
            } else if (text[i] === ')') {
                depth--;
            } else if (depth === 1 && text[i] === '$') {
                const name = text.slice(i).match(/^\$([\w-]+)\s*:/)?.[1];
                if (name) {
                    found.push(name);
                }
            }
        }
    }
    return found;
}

function checkConfiguration() {
    const check = (name, line) => {
        if (!configurable.has(name) && !wrong.has(`$${name}`)) {
            fail('config', line, `$${name} is not a !default variable`);
        }
    };
    for (const block of blocks.filter((b) => b.lang === 'scss')) {
        withVariables(block.text).forEach((name) => check(name, block.line));
    }
    lines.forEach((text, i) => {
        if (!inFence[i]) {
            spans(text)
                .flatMap(withVariables)
                .forEach((name) => check(name, i + 1));
        }
    });
    for (const { text, line } of section(
        '## Configuration Maps and Defaults'
    )) {
        const name = text.match(/^\$([\w-]+):/)?.[1];
        if (name) {
            check(name, line);
        }
    }
}

function checkVersion() {
    const want = version.split('.').slice(0, 2).join('.');
    const index = lines.findIndex((text) =>
        text.startsWith('**For @wovenui/core ')
    );
    const found = lines[index]?.match(/core (\d+\.\d+) and later/)?.[1];
    if (found !== want) {
        fail(
            'version',
            index + 1,
            `the guide says ${found ?? 'no version'}, package.json is ${version}: write "**For @wovenui/core ${want} and later.**"`
        );
    }
}

function checkSize() {
    const css = compileFile(INDEX_FILE, 'compressed').css;
    const want = `${(zlib.gzipSync(css, { level: 9 }).length / 1000).toFixed(1)} KB`;
    for (const file of [GUIDE, 'README.md']) {
        const text = fs.readFileSync(path.join(CORE_DIR, file), 'utf8');
        const found = text.match(/[\d.,]+ ?KB gzipped/gi) ?? [];
        if (found.length === 0) {
            fail('size', 0, `${file} states no "KB gzipped" size`);
        }
        for (const claim of found) {
            if (claim !== `${want} gzipped`) {
                fail(
                    'size',
                    0,
                    `${file} says "${claim}", the index entry is ${want} gzipped`
                );
            }
        }
    }
}

checkCoverage();
checkPhantoms();
checkExamples();
checkClasses();
checkConfiguration();
checkVersion();
checkSize();

if (failures.length > 0) {
    console.log(failures.join('\n'));
    console.log(`\nllms: ${failures.length} problem(s)`);
    process.exit(1);
}
console.log(
    `llms: ${mixins.size} mixins, ${functions.size} functions, ${variables.size} variables, ${blocks.length} blocks, ${Object.keys(allowlist).length} allowlisted names, all in step`
);
