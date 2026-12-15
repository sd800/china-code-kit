# China Code Kit

[Simplified Chinese](README.md)

China Code Kit is a privacy-first, browser-only toolkit for recognizing, explaining, validating, and composing identifiers used by public authorities and institutions in China. It covers 119 identifier formats across 17 subject domains, from identity documents and education credentials to company registrations, vehicle plates, court case numbers, and professional licences.

The application is entirely static. It has no backend, account system, analytics, upload feature, CDN dependency, or runtime call to an external service. It can be published directly from the root of a GitHub Pages repository or downloaded and opened locally by double-clicking <code>index.html</code>.

The interface is written in Simplified Chinese because the formats, field names, and official terminology are Chinese. This document is written independently for English-speaking users and contributors rather than as a line-by-line translation of the Chinese README.

## Why this project exists

Many Chinese identifiers are more than arbitrary strings. Their positions may encode an administrative division, date, institution, document class, industry, sequence, or check digit. Official rules are spread across standards and agency documents, while the reference tables needed to interpret them are often large.

China Code Kit brings those rules into one local web application. A user can paste a number without selecting its type first, inspect every plausible match, or open a dedicated page for one known identifier family. Where a public composition rule exists, the project also provides a guided generator that asks for meaningful fields and computes the remaining structure locally.

## Highlights

- Recognizes identifier families automatically and keeps every plausible match when formats overlap
- Provides 119 dedicated reader pages and 118 standalone generator pages
- Combines Chinese telegraph-code reading and generation in one dedicated page
- Explains meaningful fields such as issuing region, institution, date, category, serial segment, and checksum
- Calculates published check digits for formats including citizen identity numbers, Unified Social Credit Identifiers, ISBN, ISSN, patent application numbers, food licences, and VINs
- Normalizes full-width and half-width spacing, common Chinese and Western punctuation, brackets, and letter case without changing the original input field
- Accepts Chinese province names, full official names, common abbreviations, and supported Latin-letter aliases where a format uses a province prefix
- Uses guided selections for meaningful data; only semantically empty serial or sequence fields are randomized
- Produces five unique examples when a format contains a random serial field, or one deterministic result when it does not
- Runs from local files as well as HTTP(S), with no installation required
- Uses one responsive dark interface and avoids waiting for large reference tables before rendering the page
- Keeps the desktop catalog expanded in a responsive two-to-five-column layout, with touch-friendly collapsible groups on phones; the initial layout is rendered directly from static HTML and CSS

## Coverage

The internal catalog is organized by the authority or subject area that defines a format. The home page uses a smaller set of display groups, so contributors should treat the following 17-domain catalog as the canonical organization.

| Domain | Types | Representative coverage |
| --- | ---: | --- |
| Identity documents | 6 | Resident Identity Card, Hong Kong/Macao/Taiwan resident permits, Foreign Permanent Resident ID Card, driver-file number, Chinese telegraph code |
| Education | 10 | Degree and diploma numbers, higher/vocational/graduate subject codes, national student numbers, teacher qualifications, institution and staff identifiers, Putonghua certificates |
| News and publication | 5 | China Standard Book Number, ISBN, Chinese serial publication number, ISSN, Chinese Library Classification (CLC) |
| Film, radio and television | 6 | Screenplay filings, co-production filings and permits, public-screening licences, distribution licences, film scheduling identifiers |
| Market regulation | 8 | Unified Social Credit Identifier, Organization Identifier, investment-project code, food licences and filings, industrial-product licence, special-equipment identifier |
| Commerce | 9 | Patent document numbers, import/export licences, overseas investment and establishment certificates, customs declaration numbers, trademark registration number |
| Human resources and social security | 2 | Foreign national social-security number, vocational skill certificate identifier |
| Culture and tourism | 3 | Travel-agency operating licence and branch/service-outlet filing certificates |
| Industry and information technology | 3 | Telephone numbers, radio-transmission equipment approval code, network-access label code |
| Transport | 4 | Motor-vehicle registration plate, VIN, vessel identifier, road-transport certificate |
| Finance | 5 | Financial Institution Identifier, bookkeeping licence, fiscal e-receipt code, digital invoice number and invoice code |
| Justice | 3 | People's court case number, notarial certificate number, legal professional qualification certificate |
| Land and natural resources | 14 | Administrative-division codes, real-estate and natural-resource units, exploration/mining permits, environmental facilities and outlets, water permits, water-engineering supervisor registration |
| Construction | 6 | Construction permits, constructor and engineering registrations, construction safety licences and qualifications |
| Agriculture | 7 | Seed, pesticide, veterinary-drug, agricultural machinery, and organic-product identifiers |
| Health and medical products | 12 | Health-organization and practitioner identifiers, sanitation approvals, drug approvals, medical-device registrations and filings, cosmetics-production licence |
| Emergency management | 16 | Work-safety, hazardous-chemical, fireworks, controlled-precursor, assessment, inspection, and fire-engineer licences or registrations |

The complete catalog, permanent route IDs, and internal slugs are maintained in [the catalog source](assets/app/core/catalog.js). Standards and source datasets are documented in [the references file](assets/REFERENCES.md), which primarily uses the original Chinese titles of the source material.

## Identity-oriented interpretation

Identity formats receive deeper field-level treatment:

- Resident identity numbers and Hong Kong, Macao, or Taiwan resident-permit citizen numbers show the administrative division, date of birth, sex marker, and checksum result.
- The historical 15-digit first-generation citizen number shows its division, birth date, and sex field and explicitly notes that the format has no check digit.
- Foreign Permanent Resident ID Card numbers distinguish the 2004/2017 and 2023 layouts and explain the first application region, nationality, birth date, sex, and check result.
- Chinese telegraph code works in both directions for multiple Han characters. The bundled mainland table contains 7,078 characters, preserves four-digit groups and leading zeroes, and does not guess unsupported characters.

## Reading an identifier

The home page is intended for discovery: paste an unknown value and let the application test it against the catalog. If more than one rule matches, all plausible interpretations remain visible. Failed candidates are placed after candidates whose structure or checksum passes.

Each identifier family also has a focused reader at <code>/read/{route}/</code>. These pages contain a stable title, a concise rule summary, privacy information, and a type-specific input. They are useful when the user already knows the family they need to inspect.

Result states should be read as follows:

- **Structure and checksum passed** means the value satisfies the implemented public structure and checksum algorithm.
- **Structure matched** means its known positions and field constraints are consistent, but no authoritative offline source can verify issuance or current status.
- **Failed or unrecognized** means a required character, code, date, range, or check digit does not satisfy the implemented rule.

A successful structural result never proves that a document was issued, belongs to a person, remains valid, or appears in an authority's live records.

## Generating structurally valid examples

Every supported format with a public composition rule has a focused generator at <code>/encode/{route}/</code>. The form follows the human meaning of the format rather than exposing one opaque string:

- Regions, dates, institutions, document classes, professions, nationalities, and other meaningful components are selected or entered explicitly.
- Large official lists are filtered into manageable stages, such as province, institution category, and institution.
- A check digit is calculated from the selected fields whenever the algorithm is public.
- Only a serial or sequence component with no direct semantic meaning may be randomized.
- Five unique results are returned when random serial data is involved; otherwise the selected fields produce one result.

Generated values demonstrate a self-consistent public encoding rule. They are not issued credentials and must not be used to impersonate a holder, bypass a registration process, or replace an official business system.

## Run it locally

### Open the files directly

Download or clone the repository, then double-click the root <code>index.html</code>. Recognition, generation, styles, and bundled code tables continue to work under <code>file://</code>.

A browser does not allow a local file to register a Service Worker. That does not affect the core application, and the project's optional cache mode is disabled during development.

### Use a local static server

From the repository root:

~~~bash
python3 -m http.server 4173
~~~

Then open <code>http://localhost:4173/</code>.

## Publish with GitHub Pages

No build server or GitHub Actions workflow is required for deployment:

1. Commit the complete repository output to the <code>main</code> branch.
2. In **Settings → Pages**, choose **Deploy from a branch**.
3. Select <code>main</code> and <code>/ (root)</code>.

The repository includes the custom domain file for <code>id.songming.org</code>. All generated pages, data shards, and file-mode mirrors must be uploaded together.

## URL model

- <code>/</code> is the canonical home page.
- <code>/index</code>, <code>/index/</code>, and <code>/index.html</code> redirect to <code>/</code>.
- 118 standalone generators use <code>/encode/{permanent-route}/</code>.
- 119 focused readers use <code>/read/{permanent-route}/</code>.
- Chinese telegraph code uses <code>/read/a7/</code> as a combined reader/generator. <code>/encode/a7/</code> is deliberately invalid.
- Visible links, canonical metadata, and the sitemap never expose <code>index</code> or <code>index.html</code> as a page suffix.
- Unknown paths reach the custom 404 page and retain an HTTP 404 response on GitHub Pages.

The root [sitemap](sitemap.xml) contains the home page and 237 valid type pages, for 238 canonical URLs in total. [llms.txt](llms.txt) presents the same catalog by business domain for tools that support that convention.

Append an identifier directly after <code>https://id.songming.org/#</code> to recognize it on the home page. For example, open <code>https://id.songming.org/#110000</code> or <code>https://id.songming.org/#京A·12345</code>. If you build a link in code, use <code>encodeURIComponent</code> to encode the value. The browser keeps the fragment out of the HTTP request. The page removes it from the address bar and the current navigation entry before recognition, so refreshing does not replay the lookup. Share the original link only with its intended recipients because it contains the identifier.

## Privacy model

Input normalization, recognition, interpretation, checksum work, and generation all happen inside the current browser page. Submitted values and results are not:

- uploaded or transmitted;
- written to cookies, Local Storage, IndexedDB, or application caches;
- added to the URL by the site;
- retained after a refresh;
- sent to analytics or an external data service.

The dedicated reader pages are statically indexable while empty. After a user submits a value, the dynamic result view is marked to prevent indexing and snippets. A result opened from the home page is transferred once between browser windows without adding the value to the address, persistent storage, or a server request.

## Data loading and performance

The visible page shell, form structure, ordinary choices, and real defaults are rendered before specialist datasets are loaded. This keeps the first frame stable and prevents menus from shifting when data arrives.

Reference data is bundled with the repository and divided by its natural lookup boundary:

- A lightweight province index is initialized after the first frame with <code>requestIdleCallback</code> and a <code>setTimeout</code> fallback.
- Detailed administrative divisions are loaded by the first digit of their national code; Hong Kong, Macao, and Taiwan use direct built-in routes.
- Institution lists, subject catalogs, court names, nationality tables, vehicle registration authorities, and other specialist tables are loaded only for the active identifier family and visible form branch.
- Fixed-line telephone areas are split by switching center. Mobile data first loads a small network-prefix index and then one HLR shard for the matched prefix and leading HLR digit.
- File-mode mirrors use the same shard boundaries, so opening <code>index.html</code> does not require a server or a monolithic data bundle.

Online pages inline the production stylesheet to avoid a flash of unstyled content. JavaScript is split so the home page loads the catalog and routing shell first, then warms the recognition runtime only when the input receives user intent. A generator loads only the rule module for its own identifier family.

## Optional cache mode

The project calls its combined PWA, Service Worker, cache-first, manual-update, and previous-cache fallback behavior <code>cache-mode</code>. It is currently disabled while the application is under active development, so the site behaves like an ordinary static website and removes older project caches and registrations.

The implementation and switch are retained. When re-enabled, cache mode is designed to:

- start from the current local cache;
- check for same-origin updates only after an intentional double-click on the site wordmark;
- activate a new cache only after every required file is written successfully;
- keep using the old cache when an update fails;
- retain one previous version as a fallback.

## Repository layout

~~~text
.
├── index.html                 # Home page and local-file entry
├── README.md                  # Simplified Chinese project guide
├── README_en.md               # English project guide
├── encode/                    # 118 static generator routes
├── read/                      # 119 static reader routes
├── assets/
│   ├── app/                   # Browser application and generated bundles
│   ├── data/                  # Sharded reference datasets
│   ├── file-data/             # Local-file data mirrors
│   ├── icons/                 # Favicon and installable-app artwork
│   ├── styles.css             # Single dark-theme stylesheet
│   └── REFERENCES.md          # Standards and data provenance
├── development/
│   ├── scripts/               # Build and catalog-generation tools
│   ├── test/                  # Rule, routing, privacy, and regression tests
│   └── package.json           # Development-only commands
├── 404.html
├── llms.txt
├── robots.txt
├── sitemap.xml
├── sw.js
└── manifest.webmanifest
~~~

Generated pages and browser bundles are committed as final static assets. The root stays deployable without installing development dependencies.

## Development

The production site has no runtime package dependency. Node.js is needed only when editing rules, rebuilding generated pages, or running checks:

~~~bash
cd development
npm install
npm run check
npm test
npm run build
~~~

The build validates the catalog, regenerates the standalone reader and generator pages, updates metadata and CSP hashes, synchronizes <code>sitemap.xml</code> and <code>llms.txt</code>, and refreshes local-file bundles.

## Adding another identifier family

The architecture separates catalog metadata, recognition, interpretation, generation, reference data, and presentation:

1. Add the stable internal slug, permanent route, business domain, and home-page display mapping to <code>assets/app/core/catalog.js</code>.
2. Implement recognition and interpretation in the appropriate core module, then register it with the shared interpreter.
3. Add the guided form and composition rule in <code>generator-forms.js</code> and <code>generators.js</code> when a public generation rule exists.
4. Put large lookup tables under <code>assets/data/</code> and load them through the data service only when the active rule needs them.
5. Add focused tests for valid, invalid, checksum, collision, normalization, and false-positive cases.
6. Run the build so routes, metadata, the sitemap, <code>llms.txt</code>, and file-mode assets remain synchronized.

Permanent route IDs are not derived from the current array position and must never be reused after removal. The 17-domain business catalog is the source of truth; the home-page groups are only a presentation view.

## Scope and limitations

China Code Kit validates public encoding rules and interprets bundled reference data. It does not connect to government or institutional registries and cannot establish authenticity, ownership, legal validity, revocation status, or current assignment.

Administrative boundaries, institutions, telephone assignments, court designators, professional catalogs, and regulatory formats can change. The repository records dataset provenance and update notes, but users should consult the responsible authority for decisions with legal, financial, safety, or identity consequences.
