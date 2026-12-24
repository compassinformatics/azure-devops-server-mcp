import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const serverPath = fileURLToPath(new URL('../src/index.mjs', import.meta.url));
const keyringModule = `
  export class Entry {
    getPassword() { return process.env.TEST_STORED_PAT || null; }
  }
`;
const keyringUrl = `data:text/javascript,${encodeURIComponent(keyringModule)}`;
const loader = `
  export async function resolve(specifier, context, nextResolve) {
    if (specifier === '@napi-rs/keyring') {
      return { url: ${JSON.stringify(keyringUrl)}, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  }
`;
const loaderUrl = `data:text/javascript,${encodeURIComponent(loader)}`;

function runServer(overrides = {}) {
  const env = { ...process.env };
  for (const name of ['ADO_PAT', 'ADO_MCP_AUTH_TOKEN', 'PERSONAL_ACCESS_TOKEN']) {
    delete env[name];
  }
  Object.assign(env, {
    ADO_SERVER_URL: 'https://example.invalid/collection',
    ADO_DOMAINS: 'core',
    TEST_STORED_PAT: '',
    ...overrides,
  });
  return spawnSync(process.execPath, ['--no-warnings', '--experimental-loader', loaderUrl, serverPath], {
    env,
    encoding: 'utf8',
    input: '',
    timeout: 30000,
  });
}

for (const name of ['ADO_PAT', 'ADO_MCP_AUTH_TOKEN', 'PERSONAL_ACCESS_TOKEN']) {
  test(`reports ${name} without exposing its value`, () => {
    const result = runServer({ [name]: 'test-only-secret' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, new RegExp(`Using PAT from environment variable ${name}\\.`));
    assert.doesNotMatch(result.stderr, /test-only-secret/);
  });
}

test('environment variables retain precedence over other sources', () => {
  const result = runServer({
    ADO_PAT: 'first-secret',
    ADO_MCP_AUTH_TOKEN: 'second-secret',
    PERSONAL_ACCESS_TOKEN: 'third-secret',
    TEST_STORED_PAT: 'stored-secret',
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /Using PAT from environment variable ADO_PAT\./);
  assert.doesNotMatch(result.stderr, /secret/);
});

test('reports a stored credential without exposing its value', { skip: process.platform !== 'win32' }, () => {
  const result = runServer({ TEST_STORED_PAT: 'stored-secret' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /Using PAT from Windows Credential Manager\./);
  assert.doesNotMatch(result.stderr, /stored-secret/);
});

test('does not report a source when no PAT exists', () => {
  const result = runServer();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /No PAT configured/);
  assert.doesNotMatch(result.stderr, /Using PAT from/);
});
