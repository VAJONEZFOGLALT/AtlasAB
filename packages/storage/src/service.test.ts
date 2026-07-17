import { describe, it, expect, beforeEach } from "vitest";
import { StorageService } from "./service";
import { InMemoryBackend } from "./backends/inMemory";

describe("StorageService", () => {
  let service: StorageService;

  beforeEach(() => {
    service = new StorageService(new InMemoryBackend());
  });

  it("should set and get values", async () => {
    await service.set("settings", {
      showStatsBadge: true,
      autoUpdateFilters: false,
      updateIntervalHours: 12,
      allowCosmeticFiltering: true,
      fingerprintingCanvas: true,
      fingerprintingWebGL: true,
      fingerprintingAudio: true,
      fingerprintingFont: true,
      fingerprintingWebRTC: false,
      logLevel: 2,
    });

    const result = await service.get("settings");
    expect(result).toBeDefined();
    expect(result?.showStatsBadge).toBe(true);
    expect(result?.autoUpdateFilters).toBe(false);
  });

  it("should return defaults for missing keys", async () => {
    const result = await service.get("settings");
    expect(result).toBeDefined();
    expect(result?.showStatsBadge).toBe(true);
    expect(result?.autoUpdateFilters).toBe(true);
  });

  it("should remove values and return defaults after removal", async () => {
    await service.set("settings", {
      showStatsBadge: false,
      autoUpdateFilters: false,
      updateIntervalHours: 12,
      allowCosmeticFiltering: false,
      fingerprintingCanvas: true,
      fingerprintingWebGL: true,
      fingerprintingAudio: true,
      fingerprintingFont: true,
      fingerprintingWebRTC: false,
      logLevel: 2,
    });
    await service.remove("settings");

    const result = await service.get("settings");
    expect(result).toBeDefined();
    expect(result?.showStatsBadge).toBe(true);
  });

  it("should clear all values and return defaults after clear", async () => {
    await service.set("settings", {
      showStatsBadge: false,
      autoUpdateFilters: false,
      updateIntervalHours: 12,
      allowCosmeticFiltering: false,
      fingerprintingCanvas: true,
      fingerprintingWebGL: true,
      fingerprintingAudio: true,
      fingerprintingFont: true,
      fingerprintingWebRTC: false,
      logLevel: 2,
    });
    await service.clear();

    const result = await service.get("settings");
    expect(result).toBeDefined();
    expect(result?.showStatsBadge).toBe(true);
  });

  it("should migrate defaults for missing keys", async () => {
    await service.migrate();

    const settings = await service.get("settings");
    expect(settings).toBeDefined();
    expect(settings?.showStatsBadge).toBe(true);

    const theme = await service.get("theme");
    expect(theme).toBeDefined();
    expect(theme?.mode).toBe("system");
  });

  it("should not overwrite existing values during migration", async () => {
    await service.set("settings", {
      showStatsBadge: false,
      autoUpdateFilters: false,
      updateIntervalHours: 48,
      allowCosmeticFiltering: false,
      fingerprintingCanvas: true,
      fingerprintingWebGL: true,
      fingerprintingAudio: true,
      fingerprintingFont: true,
      fingerprintingWebRTC: false,
      logLevel: 3,
    });
    await service.migrate();

    const settings = await service.get("settings");
    expect(settings?.showStatsBadge).toBe(false);
    expect(settings?.updateIntervalHours).toBe(48);
  });
});
