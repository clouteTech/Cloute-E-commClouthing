import { config } from '../src/config.js';
import { openDatabase } from '../src/db.js';

openDatabase().close();
console.log(`Database is up to date: ${config.dbPath}`);
