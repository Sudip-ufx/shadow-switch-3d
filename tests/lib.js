// tests/lib.js — tiny test helpers + localStorage shim
export function installLocalStorage() {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
    _store: store,
  };
  return store;
}

export function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

export function assertEq(a, b, msg) {
  if (a !== b) throw new Error(`${msg || 'assertEq'}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

export async function runTest(name, fn) {
  try {
    await fn();
    console.log(`  PASS ${name}`);
    return true;
  } catch (e) {
    console.log(`  FAIL ${name}: ${e.message}`);
    return false;
  }
}

export async function runSuite(title, tests) {
  console.log(`\n== ${title} ==`);
  let pass = 0;
  for (const [name, fn] of tests) {
    if (await runTest(name, fn)) pass++;
  }
  const total = tests.length;
  console.log(`  ${pass}/${total} passed`);
  return pass === total;
}
