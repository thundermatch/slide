export const OWNER = 'thundermatch', REPO = 'slide', BRANCH = 'main';
export const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
export const RAW = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/`;
export const ROOT = new URL('../', import.meta.url).href;
