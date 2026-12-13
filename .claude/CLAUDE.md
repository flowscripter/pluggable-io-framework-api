# pluggable-io-framework-api notes

- Checks: `bunx tsc --noEmit -p tsconfig.json`, `bunx oxlint index.ts src/ tests/`, `bunx oxfmt --check`, `bun test`, `bun run build`, `bunx typedoc index.ts` (typedoc fails on any tsc error).
- Source grouped under `src/provider`, `src/item` (with `payload/`), `src/stream`, `src/capability`, `src/decorator`, `src/error`, `src/util`; tests mirror 1:1 under `tests/`.
- `MultipartWriter<K>` (`src/stream/MultipartWriter.ts`) is the `getMultipartWriter` return type; `getMultipartWriter(path, partSize, opts?: { resume?: ResumeToken })`. A resumable writer implements `ResumableWritable`; `isResumableWritable` accepts any object (PR #23, 3.1.0).
- `ProviderResolver.createProviderForLocation` takes a string: removing string locations would be an API major.
- `IOProviderFactory.locationSchema` TSDoc defines the location field-name convention (`path` container, `filename` entry, `pattern` glob; no such fields means always an entry). `flowscripter-io-cli` `createLocationOption` shapes prompts by these names, so renaming them is a breaking change for CLIs.
- `IOProvider.getNativeLocator?(path, { write?, expiresInSec? })` (#50): local path for `file:`, presigned URL for `s3:`, the URL for `http(s):`, `undefined` = caller falls back to io-gateway-http. README "Native Locators" documents the `ps` and TLS caveats.
- README symbol links: after `bunx typedoc index.ts`, run `python3 -I ~/projects/flowscripter/.github/actions/api-doc-links/api_doc_links.py --fix` (see the API Doc Links section of the `.github` README).
