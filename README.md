# pluggable-io-framework-api

[![version](https://raw.githubusercontent.com/flowscripter/pluggable-io-framework-api/badges/version.svg)](https://github.com/flowscripter/pluggable-io-framework-api/releases)
[![build](https://github.com/flowscripter/pluggable-io-framework-api/actions/workflows/release-bun-library.yml/badge.svg?branch=main)](https://github.com/flowscripter/pluggable-io-framework-api/actions/workflows/release-bun-library.yml?query=branch%3Amain+is%3Asuccess)
[![coverage](https://raw.githubusercontent.com/flowscripter/pluggable-io-framework-api/badges/coverage.svg)](https://github.com/flowscripter/pluggable-io-framework-api/blob/badges/coverage.md)
[![docs](https://raw.githubusercontent.com/flowscripter/pluggable-io-framework-api/badges/docs.svg)](https://flowscripter.github.io/pluggable-io-framework-api/index.html)
[![license](https://raw.githubusercontent.com/flowscripter/pluggable-io-framework-api/badges/license.svg)](https://github.com/flowscripter/pluggable-io-framework-api/blob/main/LICENSE)

> API for [pluggable-io-framework](https://github.com/flowscripter/pluggable-io-framework)

## Usage

Provider plugin authors should depend on this package (not the full
`@flowscripter/pluggable-io-framework`) as a `peerDependency`:

```jsonc
{
  "peerDependencies": {
    "@flowscripter/pluggable-io-framework-api": "*",
  },
}
```

A plugin registers an `IOProviderFactory` (and optionally
`PayloadConverter`s) via
[dynamic-plugin-framework](https://github.com/flowscripter/dynamic-plugin-framework)
using the exported extension point constants.

Key exports:

- `IOProviderFactory` - declares a provider's `protocol`, `PayloadKind`, location/config/property
  Zod schemas, and turns a location into provider config plus a `LocationTarget`. A
  `locationSchema` names its entry address fields `path`, `filename` and `pattern` (see the
  `locationSchema` docs for the convention CLIs rely on).
- `IOProvider` - a configured source/sink: streams, properties, listing and optional multipart,
  direct-transfer and resume support, plus an optional native locator (see below).
- `Item`, `JsPayload`, `NativePayload`, `PayloadKind` - the stream unit and its payload kinds.
- `StreamHandle` plus capability interfaces and guards (`RangeReadable`, `Seekable`,
  `BufferProvider`, `FillReadable`, `ResumableWritable`, ...).
- `ProviderContext`/`ProviderResolver`, `PayloadConverter`, `TelemetryHooks`,
  `TransientIOError`/`PermanentIOError`.

## Entries, Items and Parts

- An **entry** is a single stored thing a provider addresses by key: a file,
  an object, an HTTP resource. Its metadata is `EntryProperties`. Entries
  live in **containers** (directories, prefixes), and a `LocationTarget`
  names an entry, a container or a pattern of entries.
- An **item** is the unit a stream carries: optional attributes plus a
  payload (`JsPayload` or `NativePayload`). Reading an entry through a
  `StreamHandle` yields a sequence of items; writing items to a writable
  `StreamHandle` produces an entry. One entry is usually many items.
- A **part** is one byte range of an entry in a multipart transfer: an
  `index`, an `offset` and its own stream of items. An entry is split into
  parts so they can be transferred concurrently and reassembled by the
  sink's multipart writer.

```mermaid
classDiagram
    direction LR
    class Entry {
      key
      EntryProperties
    }
    class Part {
      index
      offset
      stream
    }
    class Item {
      attributes?
      payload
    }
    Entry "1" --> "*" Part : split into (multipart)
    Entry "1" --> "*" Item : streamed as
    Part "1" --> "*" Item : streamed as
```

## Native Locators

`IOProvider.getNativeLocator(path, { write?, expiresInSec? })` is optional. It returns
something a native tool such as ffprobe, mediainfo or exiftool can open itself, so no bytes
pass through the host process:

| Protocol   | Locator                                                              |
| ---------- | -------------------------------------------------------------------- |
| `file:`    | an absolute local path                                               |
| `s3:`      | a presigned `https://` URL (presigned for `PUT` when `write` is set) |
| `http(s):` | the entry's URL                                                      |

It resolves to `undefined` when the provider has no locator for that entry or access mode,
and providers without one omit the method. In both cases callers fall back to serving the
entry through [io-gateway-http](https://github.com/flowscripter/io-gateway-http).

Caveats:

- A presigned URL passed in a child process's arguments is visible to other local users
  through `ps`. Use the gateway when that matters.
- An `https://` locator needs a tool built with TLS support. The gateway serves plain HTTP
  on loopback, so it works with any build.

See [pluggable-io-framework](https://github.com/flowscripter/pluggable-io-framework)
for full documentation.

## Development

Install dependencies:

`bun install`

Build (produces `dist/` for Node.js and TypeScript consumers; Bun uses raw source directly):

`bun run build`

Test:

`bun test`

Format:

`bunx oxfmt`

Lint:

`bunx oxlint index.ts src/ tests/`

Generate HTML API documentation:

`bunx typedoc index.ts`

### API

Auto-generated API docs:

[API Documentation](https://flowscripter.github.io/pluggable-io-framework-api/index.html)

## Design Records

- [Architecture decision records](design/adr/) for decisions specific to this repo
- [Change specs and plans](design/changes/) from the agentic development workflow

## License

MIT © Flowscripter
