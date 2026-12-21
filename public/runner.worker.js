/*
 * NEXA code runner. Student JavaScript runs here, in a dedicated Web Worker:
 * no DOM, no cookies, no network (this file is served with `connect-src 'none'`),
 * and the page terminates the worker if it runs too long.
 *
 * Messages in:
 *   { id, mode: 'run',       files: {path: code}, entry }
 *   { id, mode: 'test',      files: {path: code} }               runs every *.test.js file
 *   { id, mode: 'challenge', code, functionName, tests: [{name, args, expected}] }
 * Messages out:
 *   { id, type: 'log', level, text }   { id, type: 'test', name, passed, message, file }
 *   { id, type: 'done', ok, ms }       { id, type: 'error', text }
 */
'use strict';

// Remove what student code has no business using.
// (CSP already blocks the network; this also hides the APIs.) Some are getter-only, so shadow them.
['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'BroadcastChannel', 'Worker', 'SharedWorker']
  .forEach(function (name) {
    try { Object.defineProperty(self, name, { value: undefined, configurable: false, writable: false }); } catch { /* already absent */ }
  });

function format(value, depth) {
  depth = depth || 0;
  if (typeof value === 'string') return depth ? JSON.stringify(value) : value;
  if (typeof value === 'function') return '[Function ' + (value.name || 'anonymous') + ']';
  if (typeof value === 'undefined') return 'undefined';
  if (typeof value === 'bigint') return value + 'n';
  if (typeof value === 'symbol') return value.toString();
  if (value instanceof Error) return value.name + ': ' + value.message;
  if (value === null || typeof value !== 'object') return String(value);
  if (depth > 3) return Array.isArray(value) ? '[Array]' : '[Object]';
  if (Array.isArray(value)) return '[ ' + value.map(function (v) { return format(v, depth + 1); }).join(', ') + ' ]';
  if (value instanceof Map) return 'Map(' + value.size + ') {' + Array.from(value).map(function (e) { return ' ' + format(e[0], depth + 1) + ' => ' + format(e[1], depth + 1); }).join(',') + ' }';
  if (value instanceof Set) return 'Set(' + value.size + ') { ' + Array.from(value).map(function (v) { return format(v, depth + 1); }).join(', ') + ' }';
  var keys = Object.keys(value);
  return '{ ' + keys.map(function (k) { return k + ': ' + format(value[k], depth + 1); }).join(', ') + ' }';
}

function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  var ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (var i = 0; i < ka.length; i++) if (!deepEqual(a[ka[i]], b[ka[i]])) return false;
  return true;
}

var LOG_LIMIT = 500;

function makeConsole(id) {
  var count = 0;
  function emit(level) {
    return function () {
      if (++count > LOG_LIMIT) { if (count === LOG_LIMIT + 1) self.postMessage({ id: id, type: 'log', level: 'warn', text: '… output truncated after ' + LOG_LIMIT + ' lines' }); return; }
      self.postMessage({ id: id, type: 'log', level: level, text: Array.prototype.map.call(arguments, function (a) { return format(a); }).join(' ') });
    };
  }
  return { log: emit('log'), info: emit('info'), warn: emit('warn'), error: emit('error'), debug: emit('log'), table: emit('log') };
}

function normalize(path) {
  var out = [];
  path.split('/').forEach(function (p) {
    if (!p || p === '.') return;
    if (p === '..') out.pop(); else out.push(p);
  });
  return out.join('/');
}

function dirname(path) {
  var i = path.lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}

/** CommonJS-style require across the project's files: require('./utils') */
function makeRequire(files, consoleObj, extraGlobals) {
  var cache = {};
  function load(path) {
    var candidates = [path, path + '.js', path + '/index.js'];
    for (var i = 0; i < candidates.length; i++) {
      if (Object.prototype.hasOwnProperty.call(files, candidates[i])) return candidates[i];
    }
    return null;
  }
  function requireFrom(fromFile) {
    return function require(spec) {
      if (typeof spec !== 'string') throw new TypeError('require() needs a string path');
      if (spec[0] !== '.') throw new Error('Cannot find module \'' + spec + '\'. Only project files can be required in the sandbox (e.g. require(\'./utils\')).');
      var resolved = load(normalize(dirname(fromFile) + '/' + spec));
      if (!resolved) throw new Error('Cannot find module \'' + spec + '\' from ' + fromFile);
      if (cache[resolved]) return cache[resolved].exports;
      var mod = { exports: {} };
      cache[resolved] = mod;
      execute(files[resolved], resolved, mod);
      return mod.exports;
    };
  }
  function execute(code, file, mod) {
    var names = ['module', 'exports', 'require', 'console', '__filename'].concat(Object.keys(extraGlobals || {}));
    var values = [mod, mod.exports, requireFrom(file), consoleObj, file].concat(Object.keys(extraGlobals || {}).map(function (k) { return extraGlobals[k]; }));
    var fn = new Function(names.join(','), '"use strict";\n' + code + '\n//# sourceURL=' + file);
    return fn.apply(undefined, values);
  }
  return { execute: execute };
}

function errorText(e) {
  if (!e) return 'Unknown error';
  var where = '';
  var m = /(?:\/\/# sourceURL=)?([\w./-]+\.js):(\d+):(\d+)/.exec(e.stack || '');
  if (m) where = ' (' + m[1] + ':' + Math.max(1, Number(m[2]) - 3) + ')';
  return (e.name || 'Error') + ': ' + (e.message || String(e)) + where;
}

async function runTests(id, files, consoleObj) {
  var testFiles = Object.keys(files).filter(function (f) { return /\.test\.js$/.test(f); });
  if (!testFiles.length) { consoleObj.warn('No test files. Create one ending in .test.js, e.g. src/utils.test.js'); return true; }
  var allOk = true;
  for (var t = 0; t < testFiles.length; t++) {
    var file = testFiles[t];
    var queue = [];
    var prefix = [];
    var globals = {
      describe: function (name, fn) { prefix.push(name); try { fn(); } finally { prefix.pop(); } },
      test: function (name, fn) { queue.push({ name: prefix.concat([name]).join(' › '), fn: fn }); },
      expect: function (actual) {
        function fail(msg) { throw new Error(msg); }
        return {
          toBe: function (exp) { if (!Object.is(actual, exp)) fail('expected ' + format(exp, 1) + ' but got ' + format(actual, 1)); },
          toEqual: function (exp) { if (!deepEqual(actual, exp)) fail('expected ' + format(exp, 1) + ' but got ' + format(actual, 1)); },
          toBeTruthy: function () { if (!actual) fail('expected a truthy value but got ' + format(actual, 1)); },
          toBeFalsy: function () { if (actual) fail('expected a falsy value but got ' + format(actual, 1)); },
          toContain: function (item) { if (!actual || typeof actual.includes !== 'function' || !actual.includes(item)) fail('expected ' + format(actual, 1) + ' to contain ' + format(item, 1)); },
          toThrow: function () { try { actual(); } catch { return; } fail('expected the function to throw'); },
        };
      },
    };
    globals.it = globals.test;
    var mod = { exports: {} };
    try {
      makeRequire(files, consoleObj, globals).execute(files[file], file, mod);
    } catch (e) {
      allOk = false;
      self.postMessage({ id: id, type: 'test', file: file, name: '(file failed to load)', passed: false, message: errorText(e) });
      continue;
    }
    for (var i = 0; i < queue.length; i++) {
      try {
        await queue[i].fn();
        self.postMessage({ id: id, type: 'test', file: file, name: queue[i].name, passed: true });
      } catch (e) {
        allOk = false;
        self.postMessage({ id: id, type: 'test', file: file, name: queue[i].name, passed: false, message: errorText(e) });
      }
    }
  }
  return allOk;
}

function runChallenge(id, msg, consoleObj) {
  var mod = { exports: {} };
  var fnName = String(msg.functionName);
  var code = msg.code + '\n;if (typeof ' + fnName + ' === "function") module.exports.__target = ' + fnName + ';';
  makeRequire({ 'solution.js': code }, consoleObj).execute(code, 'solution.js', mod);
  var target = mod.exports.__target;
  if (typeof target !== 'function') throw new Error('Define a function named ' + fnName + '.');
  var allOk = true;
  msg.tests.forEach(function (t) {
    try {
      var got = target.apply(undefined, JSON.parse(JSON.stringify(t.args)));
      var ok = deepEqual(got, t.expected);
      if (!ok) allOk = false;
      self.postMessage({ id: id, type: 'test', name: t.name, passed: ok, message: ok ? undefined : 'expected ' + format(t.expected, 1) + ' but got ' + format(got, 1) });
    } catch (e) {
      allOk = false;
      self.postMessage({ id: id, type: 'test', name: t.name, passed: false, message: errorText(e) });
    }
  });
  return allOk;
}

self.onmessage = async function (event) {
  var msg = event.data || {};
  var id = msg.id;
  var consoleObj = makeConsole(id);
  var start = Date.now();
  try {
    var ok = true;
    if (msg.mode === 'run') {
      var mod = { exports: {} };
      var result = makeRequire(msg.files, consoleObj).execute(msg.files[msg.entry], msg.entry, mod);
      if (result && typeof result.then === 'function') await result;
      // Let pending timers/promises settle briefly so async logs show up.
      await new Promise(function (r) { setTimeout(r, 30); });
    } else if (msg.mode === 'test') {
      ok = await runTests(id, msg.files, consoleObj);
    } else if (msg.mode === 'challenge') {
      ok = runChallenge(id, msg, consoleObj);
    } else {
      throw new Error('Unknown mode');
    }
    self.postMessage({ id: id, type: 'done', ok: ok, ms: Date.now() - start });
  } catch (e) {
    self.postMessage({ id: id, type: 'error', text: errorText(e) });
    self.postMessage({ id: id, type: 'done', ok: false, ms: Date.now() - start });
  }
};
