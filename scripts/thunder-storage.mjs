// ThunderID Next 1.33.1 initializes the OAuth callback with {} on a cold worker,
// before the layout provider runs. Give the server singleton the same state
// adapter even when initialized by a server action. Keep SDK validation intact.
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../node_modules/@thunderid/nextjs/dist/server/getClient.js', import.meta.url);
const source = readFileSync(file, 'utf8');
const init = 'if (!_instance) _instance = new ThunderIDNextClient_default();';
const replacement = `if (!_instance) {
    _instance = new ThunderIDNextClient_default();
    const initialize = _instance.initialize.bind(_instance);
    _instance.initialize = (config, store) => initialize({ storage: globalThis[Symbol.for("certtrust.oauth")], ...config }, store);
  }`;
if (!source.includes(replacement)) {
  if (!source.includes(init)) throw new Error('Review ThunderID server initialization after SDK upgrade');
  writeFileSync(file, source.replace(init, replacement));
}
