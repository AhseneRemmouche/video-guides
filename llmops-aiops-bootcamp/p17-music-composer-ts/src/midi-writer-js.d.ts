// midi-writer-js ships its types but its package.json "exports" hides them from TypeScript's NodeNext resolution.
// This one-line declaration lets tsc accept the import (the calls are checked by the tests instead).
declare module "midi-writer-js";
