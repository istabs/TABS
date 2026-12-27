// Reads a data folder from disk as the loader does: every file through toml-io. Used by the tests.
const fs = require('node:fs');
const path = require('node:path');
const io = require('../app/js/toml-io.js');

const EXAMPLE = path.join(__dirname, '..', 'example');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

// {relative path: text} of the TOML files of a folder
function texts(dir = EXAMPLE) {
  const out = {};
  for (const file of walk(dir)) {
    const rel = path.relative(dir, file).split(path.sep).join('/');
    if (io.roleOf(rel) === 'toml') out[rel] = fs.readFileSync(file, 'utf8');
  }
  return out;
}

// What the loader gives the model: the parsed files; `override` replaces the text of some (null leaves one out)
function files(dir = EXAMPLE, override = {}) {
  const all = Object.assign(texts(dir), override);
  return Object.keys(all).filter((p) => all[p] !== null).map((p) => io.parseFile(p, all[p]));
}

module.exports = { EXAMPLE, texts, files };
