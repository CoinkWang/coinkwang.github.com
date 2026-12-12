import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';

export interface AboutWork {
  title: string;
  url: string;
  year: number | string;
  cover: string;
  pixel_cover?: string;
}

export interface AboutInterest {
  key: string;
  order: number;
  icon: string;
  zh: string;
  en: string;
  alt: string;
  desc: string[];
  list_title?: string;
  list?: string[];
  works_title?: string;
  works?: AboutWork[];
  wip?: string;
}

export interface AboutData {
  interests: AboutInterest[];
  pixel_order: string[];
}

export function loadAboutData(): AboutData {
  const filePath = path.resolve(process.cwd(), '_data/about.yml');
  const raw = fs.readFileSync(filePath, 'utf8');
  return YAML.parse(raw) as AboutData;
}
