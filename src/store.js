import { appendFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

export function createStore(file) {
  mkdirSync(dirname(file), { recursive: true });
  function add(record) {
    appendFileSync(file, JSON.stringify(record) + '\n');
  }
  return {
    add,
    addOrder: add,
    list() {
      if (!existsSync(file)) return [];
      return readFileSync(file, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line));
    }
  };
}
