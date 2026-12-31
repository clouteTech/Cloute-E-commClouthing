import { PINCODE_PATTERN } from '../utils/validators';

/** Served from public/assets/data. Fetched once, the first time a pincode is looked up. */
export const PINCODE_MASTER_URL = '/assets/data/pincode-master.json';

/** One pincode of the master. Post office is filled in only when the file has a postOffice column. */
export interface PincodeLocation {
  pincode: string;
  postOffice?: string;
  /** Area name set by an administrator (Pincode Master); shown instead of the post office. */
  locationName?: string;
  /** City set by an administrator; the district is used when there is none. */
  city?: string;
  district: string;
  /** Empty for the few pincodes the source lists without a state. */
  state: string;
  country: string;
}

/**
 * The file's shape: column names, then one array of values per pincode, in that column order.
 * `{ "version": 1, "country": "India", "fields": ["district", "state"], "records": { "560001": ["Bengaluru Urban", "Karnataka"] } }`
 * A "postOffice" column may be added to `fields` (and to every record) and is then used everywhere.
 */
interface PincodeMasterFile {
  version: number;
  country: string;
  fields: string[];
  records: Record<string, unknown>;
}

const REQUIRED_FIELDS = ['district', 'state'];

/** A pincode an administrator added, imported or edited; it replaces the file's record. */
export interface PlaceRecord {
  locationName?: string;
  postOffice?: string;
  city?: string;
  district: string;
  state: string;
}

/**
 * Administrators' changes on top of the file: added or edited places, and deleted pincodes. Kept apart from the file
 * so the geographic data of India Post is never rewritten.
 */
export interface PincodeOverlay {
  places: Record<string, PlaceRecord>;
  removed: readonly string[];
}

export class PincodeMaster {
  private readonly district: number;
  private readonly state: number;
  private readonly postOffice: number;

  private readonly removed: ReadonlySet<string>;

  constructor(
    private readonly file: PincodeMasterFile,
    private readonly overlay: PincodeOverlay = { places: {}, removed: [] },
  ) {
    this.district = file.fields.indexOf('district');
    this.state = file.fields.indexOf('state');
    this.postOffice = file.fields.indexOf('postOffice');
    this.removed = new Set(overlay.removed);
  }

  /** The same file with administrators' changes applied. */
  withOverlay(overlay: PincodeOverlay): PincodeMaster {
    return new PincodeMaster(this.file, overlay);
  }

  private codeList: string[] | null = null;

  /** Every pincode, in order: the file's and added ones, without deleted ones. */
  codes(): readonly string[] {
    if (this.codeList) return this.codeList;
    const all = new Set([...Object.keys(this.file.records), ...Object.keys(this.overlay.places)]);
    for (const code of this.removed) all.delete(code);
    // Records the file lists without a district are not usable and are left out, as lookup() does.
    return (this.codeList = [...all].filter((code) => this.lookup(code)).sort());
  }

  get size(): number {
    return this.codes().length;
  }

  /** Pincodes in the file itself, before any change. */
  get datasetSize(): number {
    return Object.keys(this.file.records).length;
  }

  /** True when the pincode comes from the file (it may have been edited or deleted since). */
  inDataset(pincode: string): boolean {
    return Object.prototype.hasOwnProperty.call(this.file.records, pincode);
  }

  /** The file's own record of a pincode, ignoring administrators' changes. */
  original(pincode: string): PincodeLocation | null {
    return this.fromFile(pincode.trim());
  }

  private cityList: readonly MasterCity[] | null = null;

  /** Every city (district) with its state, once each, built on first use. Pincodes without a state are left out. */
  cities(): readonly MasterCity[] {
    if (this.cityList) return this.cityList;
    const seen = new Map<string, MasterCity>();
    for (const code of this.codes()) {
      const place = this.lookup(code);
      if (!place?.state) continue;
      const key = cityKey(place.district, place.state);
      const city = seen.get(key);
      if (city) city.pincodes++;
      else seen.set(key, { name: place.district, state: place.state, pincodes: 1 });
    }
    this.cityList = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name) || a.state.localeCompare(b.state));
    return this.cityList;
  }

  /** Cities whose name contains the text, those that start with it first. Case and spacing are ignored. */
  searchCities(text: string, limit = 8): MasterCity[] {
    const term = normalize(text);
    if (!term) return [];
    const starts: MasterCity[] = [];
    const contains: MasterCity[] = [];
    for (const city of this.cities()) {
      const name = normalize(city.name);
      if (name.startsWith(term)) starts.push(city);
      else if (name.includes(term)) contains.push(city);
    }
    return [...starts, ...contains].slice(0, limit);
  }

  /** The cities with exactly this name (one per state it is found in). */
  citiesNamed(name: string): MasterCity[] {
    const term = normalize(name);
    return term ? this.cities().filter((c) => normalize(c.name) === term) : [];
  }

  /** The location of a 6-digit pincode, or null when it is not in the master (or its row is malformed). */
  lookup(pincode: string): PincodeLocation | null {
    const code = pincode.trim();
    if (!PINCODE_PATTERN.test(code) || this.removed.has(code)) return null;
    const place = this.overlay.places[code];
    if (place) {
      if (!place.district?.trim()) return null;
      const extra = Object.fromEntries((['locationName', 'postOffice', 'city'] as const).filter((k) => place[k]?.trim()).map((k) => [k, place[k]!.trim()]));
      return { pincode: code, district: place.district.trim(), state: (place.state ?? '').trim(), country: this.file.country, ...extra };
    }
    return this.fromFile(code);
  }

  private fromFile(code: string): PincodeLocation | null {
    if (!PINCODE_PATTERN.test(code) || !Object.prototype.hasOwnProperty.call(this.file.records, code)) return null;
    const row = this.file.records[code];
    if (!Array.isArray(row) || row.length !== this.file.fields.length || !row.every((v) => typeof v === 'string')) return null;
    const district = row[this.district].trim();
    if (!district) return null;
    const postOffice = this.postOffice >= 0 ? row[this.postOffice].trim() : '';
    return { pincode: code, district, state: row[this.state].trim(), country: this.file.country, ...(postOffice ? { postOffice } : {}) };
  }
}

/** Throws when the JSON is not a pincode master, so a broken file is reported instead of silently matching nothing. */
export function parsePincodeMaster(data: unknown): PincodeMaster {
  const file = data as Partial<PincodeMasterFile> | null;
  if (!file || typeof file !== 'object') throw new Error('Pincode master: the file is not a JSON object.');
  if (file.version !== 1) throw new Error(`Pincode master: unsupported version ${String(file.version)}.`);
  if (typeof file.country !== 'string' || !file.country) throw new Error('Pincode master: "country" is missing.');
  if (!Array.isArray(file.fields) || !REQUIRED_FIELDS.every((f) => file.fields!.includes(f))) {
    throw new Error(`Pincode master: "fields" must list ${REQUIRED_FIELDS.join(' and ')}.`);
  }
  if (!file.records || typeof file.records !== 'object' || Array.isArray(file.records)) throw new Error('Pincode master: "records" must be an object keyed by pincode.');
  return new PincodeMaster(file as PincodeMasterFile);
}

/** A city (district) of the master and its state. */
export interface MasterCity {
  name: string;
  state: string;
  /** How many pincodes it has. */
  pincodes: number;
}

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim();
const cityKey = (name: string, state: string) => `${normalize(name)}|${normalize(state)}`;

let loading: Promise<PincodeMaster> | null = null;

/** Loads and checks the master once per page; later calls share the same result. A failed load is tried again next time. */
export function loadPincodeMaster(): Promise<PincodeMaster> {
  loading ??= fetch(PINCODE_MASTER_URL)
    .then((response) => {
      if (!response.ok) throw new Error(`Pincode master: could not load ${PINCODE_MASTER_URL} (HTTP ${response.status}).`);
      return response.json();
    })
    .then(parsePincodeMaster)
    .catch((error: unknown) => {
      loading = null;
      throw error;
    });
  return loading;
}
