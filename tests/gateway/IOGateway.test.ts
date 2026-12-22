import { describe, expect, test } from "bun:test";
import { z } from "zod";
import {
  type IOGateway,
  type IOGatewayFactory,
  type IOGatewayGrant,
  type IOGatewayWriteResult,
  type IOProvider,
  PLUGGABLE_IO_FRAMEWORK_GATEWAY_FACTORY_EXTENSION_POINT,
  type PayloadKind,
} from "../../index.ts";
import { exampleContext, writeEntry } from "../fixtures/exampleProvider.ts";

const fakeConfigSchema = z.object({ prefix: z.string() });
type FakeConfig = z.infer<typeof fakeConfigSchema>;

interface FakeGrant extends IOGatewayGrant {
  write(path: string, text: string): Promise<void>;
  revoked: boolean;
}

function createFakeGateway(
  config: FakeConfig,
): IOGateway & { grants: FakeGrant[] } {
  const grants: FakeGrant[] = [];
  return {
    locatorKind: "url",
    grants,
    async grantLocation(resolver, location, options) {
      const { provider, target } =
        await resolver.createProviderForLocation(location);
      const root = target.kind === "pattern" ? target.containerKey : target.key;
      const isEntry = target.kind === "entry";
      const results: IOGatewayWriteResult[] = [];
      const grant: FakeGrant = {
        locator: `${config.prefix}/${grants.length}/${root}`,
        revoked: false,
        locatorFor(path) {
          if (isEntry) {
            throw new Error("grant root is an entry");
          }
          return `${grant.locator}/${path}`;
        },
        async settled() {
          return results;
        },
        async revoke() {
          grant.revoked = true;
          await provider[Symbol.asyncDispose]();
        },
        async write(path, text) {
          if (options.scope !== "read-write") {
            results.push({
              operation: "write",
              path,
              error: new Error("read-only grant"),
            });
            return;
          }
          await writeEntry(
            provider as IOProvider<PayloadKind.Js>,
            `${root}/${path}`,
            text,
          );
          results.push({ operation: "write", path });
        },
      };
      grants.push(grant);
      return grant;
    },
    async close() {
      for (const grant of grants) {
        if (!grant.revoked) {
          await grant.revoke();
        }
      }
    },
  };
}

const fakeFactory: IOGatewayFactory<FakeConfig> = {
  id: "fake",
  locatorKind: "url",
  configSchema: fakeConfigSchema,
  async start(config) {
    return createFakeGateway(fakeConfigSchema.parse(config));
  },
};

describe("IOGateway contract", () => {
  test("extension point constant is a namespaced string", () => {
    expect(PLUGGABLE_IO_FRAMEWORK_GATEWAY_FACTORY_EXTENSION_POINT).toBe(
      "@flowscripter/pluggable-io-framework/gateway-factory",
    );
  });

  test("factory declares its id and locator kind before starting", () => {
    expect(fakeFactory.id).toBe("fake");
    expect(fakeFactory.locatorKind).toBe("url");
  });

  test("factory rejects invalid config", async () => {
    await expect(fakeFactory.start({} as never)).rejects.toThrow();
  });

  test("a container grant round-trips locatorFor, settled, revoke and close", async () => {
    const gateway = (await fakeFactory.start({
      prefix: "http://gw",
    })) as ReturnType<typeof createFakeGateway>;
    expect(gateway.locatorKind).toBe("url");

    const grant = (await gateway.grantLocation(
      exampleContext.resolver,
      "example://b/dir",
      {
        scope: "read-write",
      },
    )) as FakeGrant;
    expect(grant.locator).toBe("http://gw/0/dir");
    expect(grant.locatorFor("a.txt")).toBe("http://gw/0/dir/a.txt");

    await grant.write("a.txt", "hello");
    expect(await grant.settled()).toEqual([
      { operation: "write", path: "a.txt" },
    ]);

    await grant.revoke();
    expect(grant.revoked).toBe(true);

    const second = (await gateway.grantLocation(
      exampleContext.resolver,
      "example://b/other",
      {
        scope: "read",
      },
    )) as FakeGrant;
    await second.write("b.txt", "nope");
    const [result] = await second.settled();
    expect(result?.operation).toBe("write");
    expect(result?.error).toBeInstanceOf(Error);

    await gateway.close();
    expect(second.revoked).toBe(true);
  });

  test("locatorFor throws for an entry root", async () => {
    const gateway = await fakeFactory.start({ prefix: "http://gw" });
    const resolver = {
      async createProviderForLocation(location: string) {
        const resolved =
          await exampleContext.resolver.createProviderForLocation(location);
        return {
          ...resolved,
          target: { kind: "entry" as const, key: "dir/a.txt" },
        };
      },
    };
    const grant = await gateway.grantLocation(resolver, "example://b/dir", {
      scope: "read",
    });
    expect(grant.locator).toBe("http://gw/0/dir/a.txt");
    expect(() => grant.locatorFor("x")).toThrow();
    await gateway.close();
  });
});
