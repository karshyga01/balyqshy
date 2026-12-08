import type { BaitId, FishGroup, FishSeason } from './fish/vocab';
import type { PlaceFeature, PlaceKind, PlaceVerification } from './places/vocab';
import type { TackleLevel, TackleVerification } from './tackle/vocab';
export type Lang = 'ru' | 'kk';
export const LANGS: readonly Lang[] = ['ru', 'kk'];

/** Calendar date 'YYYY-MM-DD'. */
export type ISODate = string;

/** One string per site language. */
export type L10n = Record<Lang, string>;

/** Region = oblast or city of republican significance. Data: src/data/regions/<id>.yaml */
export interface Region {
  /** = YAML file name without extension, e.g. 'karaganda', 'almaty-obl'. */
  id: string;
  slug: L10n;
  name: L10n;
  /** Locative phrase for headings: «в Карагандинской области» / «Қарағанды облысында». */
  nameIn: L10n;
  /** Fisheries basin ids, see BASIN_IDS in src/lib/schemas.ts. */
  basins: string[];
}

/** City with a bite forecast. Data: src/data/cities/<id>.yaml */
export interface City {
  id: string;
  slug: L10n;
  name: L10n;
  /** Locative phrase, like Region.nameIn: «в Караганде» / «Қарағандыда». */
  nameIn: L10n;
  regionId: string;
  lat: number;
  lon: number;
  description: L10n;
  /** Water body ids, e.g. 'irtysh', 'kapshagai'. */
  nearbyWaters: string[];
}

/** Water body near a city. Data: src/data/waterbodies.yaml (id → entry). */
export interface Waterbody {
  /** Id used in City.nearbyWaters, e.g. 'kapshagai'. */
  id: string;
  /** Display name: «Капшагайское водохранилище» / «Қапшағай су қоймасы». */
  name: L10n;
}

/** Official document a ban period is based on. */
export interface BanSource {
  id: string;
  title: string;
  /** https URL of the document. */
  url: string;
  date: ISODate;
}

/** One closed-season period; `from` and `to` are inclusive. */
export interface BanPeriod {
  from: ISODate;
  to: ISODate;
  /** full = fishing banned everywhere in `where`; partial = banned only for some waters/methods. */
  scope: 'full' | 'partial';
  where: L10n;
  what: L10n;
  /** What is still allowed during a partial ban. */
  allowed?: L10n;
  /** Id of an entry in the record's `sources`. */
  sourceId: string;
}

/** Ban rules of one region for one year. Data: src/data/bans/<id>.yaml */
export interface BanRecord {
  regionId: string;
  year: number;
  /** Only 'verified' records are ever shown or used. */
  verification: 'draft' | 'verified';
  periods: BanPeriod[];
  sources: BanSource[];
  checkedAt: ISODate;
  fines?: L10n;
  notes?: L10n;
}

export type BanStatus =
  /** `active` = every period covering today, strictest first (full before partial, then earlier `from`); `period` = active[0]. */
  | { kind: 'banned' | 'partial'; year: number; period: BanPeriod; active: BanPeriod[]; record: BanRecord }
  | { kind: 'allowed'; year: number; record: BanRecord; next?: BanPeriod }
  /** No verified record for the current year: last year's periods shifted +1 year, never "allowed". */
  | { kind: 'reference'; lastYear: number; wouldBe: 'banned' | 'partial' | 'free'; period?: BanPeriod; /** shifted periods covering today; empty when 'free' */ active: BanPeriod[]; record: BanRecord }
  | { kind: 'unknown' };

/** Article section, named by its ru URL segment: rules (/pravila/) or guides (/gaidy/). */
export type ArticleSection = 'pravila' | 'gaidy';
/** Guide level: beginner, hobbyist, tricks («новичок», «любитель», «фишки»). */
export type ArticleLevel = 'novichok' | 'lyubitel' | 'fishki';
/**
 * Groups of the guides index (/gaidy/), in display order: winter, summer and autumn, tackle and knots, baits
 * with groundbait and the catch, useful reference (forecast, glossary).
 */
export const GUIDE_TOPICS = ['zima', 'leto-osen', 'snasti', 'nazhivki-ulov', 'poleznoe'] as const;
export type GuideTopic = (typeof GUIDE_TOPICS)[number];
/** Only 'published' articles are ever built or linked. */
export type ArticleStatus = 'draft' | 'published';

/** A source an article cites. `official`: the legal document named by the rules disclaimer. */
export interface ArticleSource {
  title: string;
  url: string;
  official?: boolean;
}

/**
 * Frontmatter of an article. Data: src/content/articles/<lang>/<slug>.mdoc (language and slug come from the
 * path). Articles in both languages with the same `translationKey` are translations of each other.
 */
export interface ArticleMeta {
  title: string;
  description: string;
  section: ArticleSection;
  /** Required for guides. */
  level?: ArticleLevel;
  /** Group of a guide on the guides index; guides without one are listed last. */
  topic?: GuideTopic;
  status: ArticleStatus;
  updatedAt: ISODate;
  translationKey: string;
  /** Region ids the article is about. */
  regions?: string[];
  /** Fish ids (src/data/fish) a guide is about: the fish pages link to it. */
  fish?: string[];
  /** Laws and other sources; required for rules. */
  sources?: ArticleSource[];
}

/** A source the fish page cites. */
export interface FishSource {
  title: string;
  /** https URL. */
  url: string;
}

/**
 * Fish species of the reference /ryby/. Data: src/data/fish/<id>.yaml; the id (file name) is the page slug
 * in both languages. Vocabularies (groups, seasons, baits): src/lib/fish/vocab.ts.
 */
export interface Fish {
  id: string;
  name: L10n;
  latin: string;
  group: FishGroup;
  /** Local Russian names, e.g. «чебак» for roach. */
  aliases: string[];
  /** Fully protected in Kazakhstan: the page says «ловить запрещено» and gives no bait advice. */
  protected: boolean;
  /** Why it may not be caught; required for protected fish. */
  protectedNote?: L10n;
  /** Warning shown on the page of a fish that may be caught (a protected look-alike, poisonous roe…). */
  caution?: L10n;
  /** Typical size, short phrase. */
  size: L10n;
  /** Where it lives in Kazakhstan (RU text; the KZ page shows basins and water bodies only). */
  habitat: string;
  /** Fisheries basin ids, see BASIN_IDS in src/lib/schemas.ts. */
  basins: string[];
  /** Water body ids from src/data/waterbodies.yaml. */
  waterbodies: string[];
  /** Bite activity Jan…Dec, 0–3 each (ActivityLevel). */
  activity: number[];
  /** Baits by season; empty lists for protected fish. */
  baits: Record<FishSeason, BaitId[]>;
  /** Long text; RU required, KZ optional (the KZ page shows a short template paragraph without it). */
  description: { ru: string; kk?: string };
  sources: FishSource[];
}

/** A source a place cites (https). For a free place it must show that fishing there is allowed or common. */
export interface PlaceSource {
  title: string;
  url: string;
}

/** Contacts of a paid pond or a base; shown only after the owner's verification. */
export interface PlaceContacts {
  /** '+7 701 234 56 78' */
  phone?: string;
  /** '+7 701 234 56 78' */
  whatsapp?: string;
  /** Instagram account without @, e.g. 'balyqshy_baza'. */
  instagram?: string;
  /** https URL. */
  website?: string;
}

/**
 * One fishing place near a city (an entry of PlacesFile.places). Vocabularies: src/lib/places/vocab.ts.
 * Price, contacts and (for paid/base) sources reach the page only when `verification` is 'verified'
 * (src/lib/places/view.ts).
 */
export interface Place {
  /** Slug, unique within the file; the anchor of the place on the city page. */
  id: string;
  /** KZ name optional: the KZ page shows the RU name without it. */
  name: { ru: string; kk?: string };
  kind: PlaceKind;
  /** Id in src/data/waterbodies.yaml. */
  waterbody?: string;
  /** Where it is and how to get there, RU: «45 км к югу от города, трасса на …». */
  area: string;
  /** Both or neither; inside Kazakhstan. */
  lat?: number;
  lon?: number;
  /** Fish ids (src/data/fish). */
  fish: string[];
  features: PlaceFeature[];
  /** Practical text, RU. */
  description: string;
  /** Safety or legal warning, RU (reserve zone, unstable ice…). */
  caution?: string;
  /** Paid/base only. */
  price?: string;
  /** Paid/base only. */
  contacts?: PlaceContacts;
  verification: PlaceVerification;
  checkedAt: ISODate;
  sources: PlaceSource[];
}

/** Places around one city. Data: src/data/places/<cityId>.yaml (file name = cityId). */
export interface PlacesFile {
  cityId: string;
  /** Fishing around the city, RU required; without kk the KZ page links to the RU text. */
  intro: { ru: string; kk?: string };
  places: Place[];
}

/** A store page where an example product is sold (https). Shown only after the owner's verification. */
export interface TackleStore {
  /** Store name as the buyer knows it, e.g. «Kaspi.kz». */
  store: string;
  url: string;
}

/** A source of a product's specs (manufacturer page, catalogue). Shown only after verification, like stores. */
export interface TackleSource {
  title: string;
  url: string;
}

/**
 * One example product of a tackle item. Name, level and specs are published at once; price, stores and
 * sources reach the page only when `verification` is 'verified' (src/lib/tackle/view.ts optionDetails).
 */
export interface TackleOption {
  /** Exact model as sold, e.g. «Shimano FX 2500 FC». */
  name: string;
  level: TackleLevel;
  /** Key specs, RU, short: «2,4 м, тест 5–25 г, углепластик». */
  specs: string;
  /** Typical price in tenge at `checkedAt`; required once verified. */
  price?: number;
  stores: TackleStore[];
  sources: TackleSource[];
  verification: TackleVerification;
  /** Last check of price and stores (by research or by the owner). */
  checkedAt: ISODate;
}

/** One thing to buy (rod, reel, line…) with what to look for and 2–3 example products. */
export interface TackleItem {
  /** Slug, unique within the set; the anchor of the item on the set page. */
  id: string;
  /** Category name, short: «Удилище» / «Қармақсап». */
  name: L10n;
  /** What to look for and why, RU (published at once). */
  lookFor: string;
  /** Typical mistakes, RU. */
  mistakes?: string;
  options: TackleOption[];
}

/** One tackle set for beginners. Data: src/data/tackle/<setId>.yaml (file name = set id = page slug). */
export interface TackleSet {
  /** Page title and H1; KZ short. */
  title: L10n;
  /** Meta description, RU (the KZ page builds its own from the item names). */
  description: string;
  /** RU required; without kk the KZ page links to the RU text. */
  intro: { ru: string; kk?: string };
  /** Slugs of RU guides (src/content/articles/ru/<slug>.mdoc, section gaidy) this set belongs to. */
  guides: string[];
  items: TackleItem[];
}
