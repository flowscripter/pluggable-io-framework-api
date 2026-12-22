import type { ZodType } from "zod";
import type { ProviderResolver } from "../provider/ProviderContext.ts";

/**
 * Extension point constant that a `dynamic-plugin-framework` `Plugin`'s
 * `ExtensionDescriptor.extensionPoint` must match to be discovered as a
 * pluggable-io-framework gateway.
 */
export const PLUGGABLE_IO_FRAMEWORK_GATEWAY_FACTORY_EXTENSION_POINT =
  "@flowscripter/pluggable-io-framework/gateway-factory";

/** What a grant allows: reads only, or reads, writes and deletes. */
export type IOGatewayScope = "read" | "read-write";

/** The kind of locator a gateway hands out: a URL or a local path. */
export type IOGatewayLocatorKind = "url" | "path";

/** The outcome of one write or delete made through a grant. */
export interface IOGatewayWriteResult {
  operation: "write" | "delete";
  /** The path, relative to the grant's root, that was written or deleted. */
  path: string;
  /** Set when the operation failed. */
  error?: unknown;
}

/**
 * Access to one location through a gateway. The grant owns the provider it
 * resolved for the location and disposes it on {@link revoke}.
 */
export interface IOGatewayGrant {
  /** The locator for the grant's root: a container or a single entry. */
  readonly locator: string;

  /**
   * The locator for a path below a container root. Throws when the grant's
   * root is a single entry.
   */
  locatorFor(path: string): string;

  /** Resolves, once every write and delete in flight has finished, with their results. */
  settled(): Promise<readonly IOGatewayWriteResult[]>;

  /** Stops serving the grant and disposes its provider. */
  revoke(): Promise<void>;
}

/**
 * A started gateway: it serves locations to tools that cannot use an
 * `IOProvider` directly, such as native executables.
 */
export interface IOGateway {
  readonly locatorKind: IOGatewayLocatorKind;

  /**
   * Resolves `location` through `resolver` and grants access to it with the
   * given scope.
   */
  grantLocation(
    resolver: ProviderResolver,
    location: string,
    options: { scope: IOGatewayScope },
  ): Promise<IOGatewayGrant>;

  /** Revokes every open grant and stops the gateway. */
  close(): Promise<void>;
}

/**
 * Returned (as `unknown`, cast at the extension point boundary) from
 * `ExtensionFactory.create()` in a `dynamic-plugin-framework`
 * `ExtensionDescriptor` registered for
 * {@link PLUGGABLE_IO_FRAMEWORK_GATEWAY_FACTORY_EXTENSION_POINT}.
 */
export interface IOGatewayFactory<TConfig = unknown> {
  /** Unique gateway ID that a host chooses by. */
  readonly id: string;

  readonly locatorKind: IOGatewayLocatorKind;

  readonly configSchema: ZodType<TConfig>;

  start(config?: TConfig): Promise<IOGateway>;
}
