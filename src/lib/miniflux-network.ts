import { lookup } from "node:dns";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";
import { Agent } from "undici";

const globalIpv6 = ipaddr.IPv6.parse("2000::");

export function isPublicAddress(value: string) {
  const address = ipaddr.process(value);
  if (address.range() !== "unicast") return false;
  if (address instanceof ipaddr.IPv6) return address.match(globalIpv6, 3);
  // Azure reserves this address for platform services despite its public range.
  return address.toString() !== "168.63.129.16";
}

export class PublicAddressRequiredError extends Error {
  constructor() {
    super("私网 Miniflux 地址需要由管理员配置");
  }
}

export function isPublicAddressError(error: unknown) {
  return error instanceof PublicAddressRequiredError ||
    (error instanceof Error && error.cause instanceof PublicAddressRequiredError);
}

const publicAgent = new Agent({
  connect: {
    lookup(hostname, options, callback) {
      lookup(hostname, { all: true, family: options.family, hints: options.hints }, (err, addresses) => {
        if (err) return callback(err, "", 0);
        const publicAddresses = addresses.filter(({ address }) => isPublicAddress(address));
        const first = publicAddresses[0];
        if (!first) return callback(new PublicAddressRequiredError(), "", 0);
        // The socket connects to the checked DNS result without a second lookup.
        if (options.all) return callback(null, publicAddresses);
        callback(null, first.address, first.family);
      });
    },
  },
});

export async function fetchMiniflux(
  serverUrl: string,
  path: string,
  configured: boolean,
  init: RequestInit
) {
  const hostname = new URL(serverUrl).hostname.replace(/^\[|\]$/g, "");
  if (!configured && isIP(hostname) && !isPublicAddress(hostname)) {
    throw new PublicAddressRequiredError();
  }
  const timeout = AbortSignal.timeout(15_000);
  const options: RequestInit & { dispatcher?: Agent } = {
    ...init,
    cache: "no-store",
    redirect: "error",
    signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
  };
  if (!configured) options.dispatcher = publicAgent;
  return fetch(serverUrl + path, options);
}
