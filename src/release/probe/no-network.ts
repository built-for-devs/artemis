// Takes the network away from the fingerprint probe. Node's permission model limits file reads,
// child processes and workers, but not the network, so this patches every way out to throw:
// fetch, raw and TLS sockets, HTTP(S) requests, HTTP/2 and DNS. run.ts imports it first, before
// any catalog code loads. The probe never needs the network: every model and provider is scripted.
import dgram from "node:dgram";
import dns from "node:dns";
import http from "node:http";
import http2 from "node:http2";
import https from "node:https";
import { syncBuiltinESMExports } from "node:module";
import net from "node:net";
import tls from "node:tls";

const refuse = (what: string) => (): never => {
  throw new Error(`the fingerprint probe has no network (${what})`);
};

/* eslint-disable @typescript-eslint/no-explicit-any */
const patch = (target: any, names: string[], label: string): void => {
  for (const name of names) {
    if (typeof target[name] === "function") target[name] = refuse(`${label}.${name}`);
  }
};

globalThis.fetch = (async () => refuse("fetch")()) as typeof fetch;
patch(globalThis, ["WebSocket", "EventSource"], "globalThis");
patch(net, ["connect", "createConnection"], "net");
patch(net.Socket.prototype, ["connect"], "net.Socket");
patch(tls, ["connect"], "tls");
patch(http, ["request", "get"], "http");
patch(https, ["request", "get"], "https");
patch(http2, ["connect"], "http2");
patch(dgram, ["createSocket"], "dgram");
patch(dns, ["lookup", "resolve", "resolve4", "resolve6", "resolveAny"], "dns");
patch(dns.promises, ["lookup", "resolve", "resolve4", "resolve6", "resolveAny"], "dns.promises");
// Named imports of the built-ins (import { connect } from "node:net") see the patched functions too.
syncBuiltinESMExports();
