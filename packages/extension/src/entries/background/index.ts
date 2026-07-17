import { StorageService } from "@atlas/storage";
import { InMemoryBackend } from "@atlas/storage";
import { STATS_RESET_ALARM_NAME } from "@atlas/core";
import { ChromeStorageBackend } from "../../backends/chromeStorage";
import {
  createEventBus,
  createStatsCollector,
  createActivityCollector,
  createLogCollector,
  createExtensionBridge,
  createDNRRequestSource,
  createFilterListManager,
} from "@atlas/engine";
import { createPipelineOrchestrator } from "../../pipeline/orchestrator";
import { getSessionStorage, isFirefox } from "../../lib/firefoxSessionStorage";
import { attachFirefoxWebRequestBlocker } from "../../lib/firefoxWebRequestBlocker";

const chromeStorage = new ChromeStorageBackend();
const storage = new StorageService(chromeStorage);
const inMemory = new InMemoryBackend();
const eventBus = createEventBus();
const statsCollector = createStatsCollector(eventBus, storage);
const activityCollector = createActivityCollector(eventBus);
const logCollector = createLogCollector(eventBus);
const bridge = createExtensionBridge(eventBus);
const dnrSource = createDNRRequestSource(eventBus, getSessionStorage());
const filterManager = createFilterListManager(chromeStorage);
const pipeline = createPipelineOrchestrator(filterManager, inMemory);

if (isFirefox) {
  attachFirefoxWebRequestBlocker(eventBus);
}

let initialized = false;

console.log("[BOOT] Atlas background worker loaded");
console.log("[BOOT]   DNR available:", typeof chrome.declarativeNetRequest);

async function initialize(): Promise<void> {
  if (initialized) return;
  initialized = true;

  await storage.migrate();
  statsCollector.initialize();
  activityCollector.initialize();
  logCollector.initialize();
  await bridge.initialize();
  await dnrSource.initialize();

  const report = await pipeline.initialize();

  console.log(
    `Atlas initialized: ${report.totalNetworkRules} network rules, ` +
    `${report.totalCosmeticRules} cosmetic rules, ` +
    `${report.lists.length} filter lists, ` +
    `${report.dnrRulesInstalled} DNR rules installed`,
  );

  registerAlarms();
  registerListeners();
}

const FILTER_UPDATE_ALARM = "atlas:updateFilters";

function registerAlarms(): void {
  chrome.alarms.clear(FILTER_UPDATE_ALARM, () => {
    chrome.alarms.create(FILTER_UPDATE_ALARM, { periodInMinutes: 60 });
  });
  chrome.alarms.clear(STATS_RESET_ALARM_NAME, () => {
    chrome.alarms.create(STATS_RESET_ALARM_NAME, { periodInMinutes: 60 });
  });
}

let listenersRegistered = false;

function registerListeners(): void {
  if (listenersRegistered) return;
  listenersRegistered = true;

  chrome.alarms.onAlarm.addListener((alarm) => {
    switch (alarm.name) {
      case FILTER_UPDATE_ALARM:
        handleScheduledFilterUpdate();
        break;
      case STATS_RESET_ALARM_NAME:
        handleStatsReset();
        break;
    }
  });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (typeof message !== "object" || message === null) return false;
    const msg = message as Record<string, unknown>;
    if (msg.source !== "atlas") return false;

    switch (msg.type) {
      case "getState": {
        statsCollector.getStats().then((stats) => {
          sendResponse({ source: "atlas", type: "stateUpdate", payload: { stats, activity: activityCollector.getRecentActivity(50) } });
        });
        return true;
      }
      case "getCosmeticRules": {
        const domain = typeof msg.domain === "string" ? msg.domain : "";
        const rules = pipeline.getCosmeticRulesForDomain(domain);
        sendResponse({ source: "atlas", type: "cosmeticRules", rules });
        return true;
      }
      case "getPipelineReport": {
        sendResponse({ source: "atlas", type: "pipelineReport", report: pipeline.getReport() });
        return true;
      }
      case "getReadiness": {
        sendResponse({ source: "atlas", type: "readiness", readiness: pipeline.getReadiness() });
        return true;
      }
      case "getLogEntries": {
        const filterObj = typeof msg.filter === "object" && msg.filter !== null ? msg.filter : {};
        const limit = typeof msg.limit === "number" ? msg.limit : 500;
        const logFilter = filterObj as { domain?: string; sourceDomain?: string; type?: string; blocked?: boolean; ruleListId?: string; search?: string };
        const entries = logCollector.getFiltered(logFilter, limit);
        sendResponse({ source: "atlas", type: "logEntries", entries, count: logCollector.getCount() });
        return true;
      }
      case "logExport": {
        const fmt = typeof msg.format === "string" ? msg.format : "json";
        const data = fmt === "csv" ? logCollector.exportCsv() : logCollector.exportJson();
        sendResponse({ source: "atlas", type: "logExport", format: fmt, data });
        return true;
      }
      case "logClear": {
        logCollector.clear();
        sendResponse({ source: "atlas", type: "logCleared" });
        return true;
      }
      case "logPause": {
        logCollector.pause();
        sendResponse({ source: "atlas", type: "logPaused" });
        return true;
      }
      case "logResume": {
        logCollector.resume();
        sendResponse({ source: "atlas", type: "logResumed" });
        return true;
      }
    }
    return false;
  });
}

async function handleScheduledFilterUpdate(): Promise<void> {
  const settings = await storage.get("settings");
  if (!settings?.autoUpdateFilters) return;
  const report = await pipeline.updateAllFilters();
  if (report.errors.length > 0) {
    console.warn("Filter update completed with errors:", report.errors);
  }
}

async function handleStatsReset(): Promise<void> {
  const stats = await storage.get("stats");
  if (!stats) return;
  const now = Date.now();
  const hoursSinceReset = (now - stats.lastReset) / (1000 * 60 * 60);
  if (hoursSinceReset >= 24) {
    await storage.set("stats", { ...stats, todayBlocked: 0, lastReset: now });
  }
}

let initializationPromise: Promise<void> | null = null;

function safeInitialize(): Promise<void> {
  if (initializationPromise) return initializationPromise;
  initializationPromise = initialize();
  return initializationPromise;
}

// Always initialize on module load (handles both fresh install and SW restart)
safeInitialize();

// Also listen for install/startup events for reliability
chrome.runtime.onInstalled.addListener(() => { safeInitialize(); });
chrome.runtime.onStartup.addListener(() => { safeInitialize(); });
