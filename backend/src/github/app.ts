import { readFileSync } from 'node:fs';
import { App } from 'octokit';

const appId = process.env.GITHUB_APP_ID;
const keyPath = process.env.GITHUB_PRIVATE_KEY_PATH;

if (!appId || !keyPath) {
  throw new Error('Missing GITHUB_APP_ID or GITHUB_PRIVATE_KEY_PATH in .env');
}

const app = new App({
  appId,
  privateKey: readFileSync(keyPath, 'utf8'),
});

// Returns a GitHub client that can act on one installation (one account's repos).
export function getInstallationClient(installationId: number) {
  return app.getInstallationOctokit(installationId);
}