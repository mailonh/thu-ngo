import {readFile} from 'node:fs/promises';

export const projectRoot = new URL('../', import.meta.url);
export async function loadResources() {
  const paths = {
    gateHTML: 'index.html',
    heartHTML: 'heart.html',
    errorHTML: '404.html',
    css: 'assets/style.css',
    client: 'assets/app.js',
    favicon: 'assets/favicon.svg',
    robots: 'robots.txt',
    letter: 'content/letter.json',
  };
  const entries = await Promise.all(Object.entries(paths).map(async ([name,path]) => {
    const value = await readFile(new URL(path,projectRoot),'utf8');
    return [name,name === 'letter' ? JSON.parse(value) : value];
  }));
  const resources = Object.fromEntries(entries);
  if (!Array.isArray(resources.letter) || resources.letter.length === 0 || resources.letter.some(p => typeof p.text !== 'string' || !p.text.trim())) {
    throw new Error('content/letter.json phải là danh sách các đoạn có trường text.');
  }
  return resources;
}
