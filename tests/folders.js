// A base folder and restricted folders in memory, for the tests of several folders (workspace.js and the services).
const { Workspace } = require('../app/js/workspace.js');
const { MemoryStorage } = require('../app/js/storage.js');
const { PEOPLE, SETTINGS, LISTS } = require('./services.js');

const list = (id, name) => '\n[[lists]]\nid = "' + id + '"\nname = "' + name + '"\n';
const lists = (...l) => 'schema = 1\n' + l.map((x) => list(...x)).join('');
const task = (title, more = '') => 'schema = 1\ntitle = "' + title + '"\n' + more;
const T = (id) => 'tasks/items/' + id + '.toml';

// Counts what is written, and fails as `storage.fail(path)` says (an Error, or null)
function watched(files, name) {
  const s = new MemoryStorage(files, name), write = s.write.bind(s), remove = s.remove.bind(s), ls = s.list.bind(s);
  s.writes = [];
  s.write = async (p, t) => { const e = s.fail && s.fail(p); if (e) throw e; s.writes.push(p); return write(p, t); };
  s.remove = async (p) => { const e = s.fail && s.fail(p); if (e) throw e; s.writes.push('-' + p); return remove(p); };
  s.list = async (d) => { if (s.down) throw s.down; return ls(d); };
  s.outside = write;
  s.text = (p) => (s.files[p] || {}).text;
  return s;
}
const base = (more) => watched(Object.assign({ 'people.toml': PEOPLE, 'settings.toml': SETTINGS, 'tasks/tasks.toml': LISTS, [T('a')]: task('A', 'list = "1"\n') }, more), 'data');
const board = (more) => watched(Object.assign({ 'tasks/tasks.toml': lists(['b1', 'Board']), [T('x')]: task('X', 'list = "b1"\nassignee = "1"\nlinks = ["task:a"]\n') }, more), 'Board');
const hr = (more) => watched(Object.assign({ 'tasks/tasks.toml': lists(['h1', 'Work']), [T('y')]: task('Y', 'list = "h1"\n') }, more), 'HR');

// {ws, base, board, hr}: the folders given are attached, with their names as keys in lower case
async function joined(b = base(), ...others) {
  const ws = new Workspace(b, { now: () => Date.parse('2027-01-05T10:00:00Z') });
  await ws.load();
  for (const s of others) await ws.attach({ key: s.name.toLowerCase(), name: s.name, storage: s });
  return ws;
}

module.exports = { list, lists, task, T, watched, base, board, hr, joined };
