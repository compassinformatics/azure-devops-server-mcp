const credentialService = 'ado-server-mcp';

export function normalizeCredentialAccount(serverUrl) {
  const url = new URL(serverUrl);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('ADO_SERVER_URL must be an HTTP(S) URL without embedded credentials.');
  }
  url.search = '';
  url.hash = '';
  url.pathname = url.pathname.replace(/\/+$/, '') || '/';
  return url.toString().replace(/\/$/, '') || `${url.protocol}//${url.host}`;
}

export async function getStoredPat(serverUrl) {
  const entry = await getCredentialEntry(serverUrl);
  return entry.getPassword();
}

export async function setStoredPat(serverUrl, pat) {
  const entry = await getCredentialEntry(serverUrl);
  entry.setPassword(pat);
}

export async function deleteStoredPat(serverUrl) {
  const entry = await getCredentialEntry(serverUrl);
  return entry.deletePassword();
}

async function getCredentialEntry(serverUrl) {
  if (process.platform !== 'win32') {
    throw new Error('Windows Credential Manager is only available on Windows.');
  }

  const { Entry } = await import('@napi-rs/keyring');
  return new Entry(credentialService, normalizeCredentialAccount(serverUrl));
}
