#!/usr/bin/env node
import { emitKeypressEvents } from 'node:readline';
import {
  deleteStoredPat,
  normalizeCredentialAccount,
  setStoredPat,
} from './credential-store.mjs';

const [action, collectionUrl, ...extraArgs] = process.argv.slice(2);

if (process.platform !== 'win32') {
  throw new Error('This credential manager command is supported on Windows only.');
}

if (!['set', 'delete'].includes(action) || !collectionUrl || extraArgs.length > 0) {
  console.error('Usage: ado-server-mcp-credential <set|delete> <collection-url>');
  process.exitCode = 2;
} else {
  const account = normalizeCredentialAccount(collectionUrl);
  if (action === 'set') {
    const pat = await readSecret('Azure DevOps PAT: ');
    if (!pat.trim()) {
      throw new Error('The PAT cannot be empty.');
    }
    await setStoredPat(account, pat);
    console.log(`Stored PAT for ${account} in Windows Credential Manager.`);
  } else {
    const deleted = await deleteStoredPat(account);
    console.log(
      deleted
        ? `Removed stored PAT for ${account} from Windows Credential Manager.`
        : `No stored PAT found for ${account}.`,
    );
  }
}

function readSecret(prompt) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('Reading a PAT requires an interactive terminal.');
  }

  return new Promise((resolve, reject) => {
    const wasRaw = process.stdin.isRaw;
    process.stdout.write(prompt);
    emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();

    let value = '';
    const cleanup = () => {
      process.stdin.off('keypress', onKeypress);
      process.stdin.setRawMode(wasRaw);
      process.stdin.pause();
      process.stdout.write('\n');
    };
    const onKeypress = (character, key = {}) => {
      if (key.ctrl && key.name === 'c') {
        cleanup();
        reject(new Error('Credential entry cancelled.'));
      } else if (key.name === 'return' || key.name === 'enter') {
        cleanup();
        resolve(value);
      } else if (key.name === 'backspace') {
        value = value.slice(0, -1);
      } else if (character && !key.ctrl && !key.meta) {
        value += character;
      }
    };

    process.stdin.on('keypress', onKeypress);
  });
}
