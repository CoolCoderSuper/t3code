import { readPrimaryEnvironmentTarget } from "./target";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { resolvePrimaryEnvironmentHttpUrl } from ".";

function installTestBrowser(url: string) {
  vi.stubGlobal("window", {
    location: new URL(url),
    history: {
      replaceState: vi.fn(),
    },
  });
}

describe("environmentBootstrap", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    installTestBrowser("http://localhost/");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("rebinds a matching loopback target when the server is opened over the LAN", () => {
    vi.stubEnv("VITE_HTTP_URL", "http://127.0.0.1:13773");
    vi.stubEnv("VITE_WS_URL", "ws://127.0.0.1:13773");
    installTestBrowser("http://192.168.11.75:13773/");

    expect(readPrimaryEnvironmentTarget()).toEqual({
      source: "configured",
      target: {
        httpBaseUrl: "http://192.168.11.75:13773/",
        wsBaseUrl: "ws://192.168.11.75:13773/",
      },
    });
    expect(resolvePrimaryEnvironmentHttpUrl("/api/auth/session")).toBe(
      "http://192.168.11.75:13773/api/auth/session",
    );
  });
  it("does not rebind a loopback target on a different port", () => {
    vi.stubEnv("VITE_HTTP_URL", "http://127.0.0.1:13773");
    vi.stubEnv("VITE_WS_URL", "ws://127.0.0.1:13773");
    installTestBrowser("http://192.168.11.75:8080/");

    expect(readPrimaryEnvironmentTarget()?.target).toEqual({
      httpBaseUrl: "http://127.0.0.1:13773/",
      wsBaseUrl: "ws://127.0.0.1:13773/",
    });
  });

  it("uses https descriptor urls when the primary environment uses wss", () => {
    vi.stubEnv("VITE_HTTP_URL", "https://remote.example.com");
    vi.stubEnv("VITE_WS_URL", "wss://remote.example.com");

    expect(resolvePrimaryEnvironmentHttpUrl("/.well-known/t3/environment")).toBe(
      "https://remote.example.com/.well-known/t3/environment",
    );
  });
});
