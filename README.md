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

A plugin registers an [`IOProviderFactory`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/IOProviderFactory.html) (and optionally
[`PayloadConverter`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/PayloadConverter.html)s) via
[dynamic-plugin-framework](https://github.com/flowscripter/dynamic-plugin-framework)
using the exported extension point constants.

Key exports:

- [`IOProviderFactory`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/IOProviderFactory.html) - declares a provider's `protocol`, [`PayloadKind`](https://flowscripter.github.io/pluggable-io-framework-api/enums/PayloadKind.html), location/config/property
  Zod schemas, and turns a location into provider config plus a [`LocationTarget`](https://flowscripter.github.io/pluggable-io-framework-api/types/LocationTarget.html). A
  `locationSchema` names its entry address fields `path`, `filename` and `pattern` (see the
  `locationSchema` docs for the convention CLIs rely on).
- [`IOProvider`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/IOProvider.html) - a configured source/sink: streams, properties, listing and optional multipart,
  direct-transfer and resume support, plus an optional native locator (see below).
- [`Item`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/Item.html), [`JsPayload`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/JsPayload.html), [`NativePayload`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/NativePayload.html), [`PayloadKind`](https://flowscripter.github.io/pluggable-io-framework-api/enums/PayloadKind.html) - the stream unit and its payload kinds.
- [`StreamHandle`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/StreamHandle.html) plus capability interfaces and guards ([`RangeReadable`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/RangeReadable.html), [`Seekable`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/Seekable.html),
  [`BufferProvider`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/BufferProvider.html), [`FillReadable`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/FillReadable.html), [`ResumableWritable`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/ResumableWritable.html), ...).
- [`ProviderContext`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/ProviderContext.html)/[`ProviderResolver`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/ProviderResolver.html), [`PayloadConverter`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/PayloadConverter.html), [`TelemetryHooks`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/TelemetryHooks.html),
  [`TransientIOError`](https://flowscripter.github.io/pluggable-io-framework-api/classes/TransientIOError.html)/[`PermanentIOError`](https://flowscripter.github.io/pluggable-io-framework-api/classes/PermanentIOError.html).

## Entries, Items and Parts

- An **entry** is a single stored thing a provider addresses by key: a file,
  an object, an HTTP resource. Its metadata is [`EntryProperties`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/EntryProperties.html). Entries
  live in **containers** (directories, prefixes), and a [`LocationTarget`](https://flowscripter.github.io/pluggable-io-framework-api/types/LocationTarget.html)
  names an entry, a container or a pattern of entries.
- An **item** is the unit a stream carries: optional attributes plus a
  payload ([`JsPayload`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/JsPayload.html) or [`NativePayload`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/NativePayload.html)). Reading an entry through a
  [`StreamHandle`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/StreamHandle.html) yields a sequence of items; writing items to a writable
  [`StreamHandle`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/StreamHandle.html) produces an entry. One entry is usually many items.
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

## Gateways

When `getNativeLocator` gives `undefined`, a host serves the entry to a native tool through a
gateway instead. A gateway is a plugin that registers an [`IOGatewayFactory`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/IOGatewayFactory.html) under
[`PLUGGABLE_IO_FRAMEWORK_GATEWAY_FACTORY_EXTENSION_POINT`](https://flowscripter.github.io/pluggable-io-framework-api/variables/PLUGGABLE_IO_FRAMEWORK_GATEWAY_FACTORY_EXTENSION_POINT.html). The host picks a factory by its
`id` and starts it to get an [`IOGateway`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/IOGateway.html).

`IOGateway.grantLocation(resolver, location, { scope })` resolves the location through a
[`ProviderResolver`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/ProviderResolver.html) and returns an [`IOGatewayGrant`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/IOGatewayGrant.html), which owns that provider. The scope is
`read` or `read-write`. A grant gives:

- `locator`: what a tool opens for the grant's root, a container or a single entry
- `locatorFor(path)`: the locator for a path below a container root
- `settled()`: the [`IOGatewayWriteResult`](https://flowscripter.github.io/pluggable-io-framework-api/interfaces/IOGatewayWriteResult.html) of each write and delete, once they finish
- `revoke()`: stops serving the grant and disposes its provider

`IOGateway.close()` revokes every open grant. A gateway's `locatorKind` says whether its
locators are URLs (`url`) or local paths (`path`). The contract names no HTTP type;
[io-gateway-http](https://github.com/flowscripter/io-gateway-http) is the HTTP
implementation.

## Development

Install dependencies:

`bun install`

Build (produces `dist/` for Node.js and TypeScript consumers; Bun uses raw source directly):

`bun run build`

Test:

`bun test`

Format:

`bun fmt`

Format check:

`bun fmt --check`

Lint (warnings fail the check):

`bun lint --max-warnings=0 index.ts src/ tests/`

Formatting and linting use Bun's built-in `bun fmt` and `bun lint` with their default style and rules. Lint warnings fail the check, as they do in CI.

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
