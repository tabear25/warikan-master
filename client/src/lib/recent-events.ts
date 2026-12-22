import type { Event, EventType } from "@shared/schema";
import { EVENT_TYPES } from "@shared/schema";

const STORAGE_KEY = "warikan-master:recent-events:v1";
const MAX_RECENT_EVENTS = 6;

export interface RecentEventEntry {
  id: number;
  name: string;
  keyword: string;
  type: EventType;
  startDate: string | null;
  endDate: string | null;
  isSettled: boolean;
  visitedAt: string;
}

function isBrowserStorageAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function normalizeEventType(value: unknown): EventType {
  return typeof value === "string" && (EVENT_TYPES as readonly string[]).includes(value)
    ? (value as EventType)
    : "other";
}

export function loadRecentEvents(): RecentEventEntry[] {
  if (!isBrowserStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is Record<string, unknown> =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as Record<string, unknown>).id === "number" &&
          typeof (item as Record<string, unknown>).name === "string" &&
          typeof (item as Record<string, unknown>).keyword === "string",
      )
      .map((item) => ({
        id: item.id as number,
        name: item.name as string,
        keyword: item.keyword as string,
        type: normalizeEventType(item.type),
        startDate: typeof item.startDate === "string" ? item.startDate : null,
        endDate: typeof item.endDate === "string" ? item.endDate : null,
        isSettled: Boolean(item.isSettled),
        visitedAt: typeof item.visitedAt === "string" ? item.visitedAt : "",
      }))
      .slice(0, MAX_RECENT_EVENTS);
  } catch {
    return [];
  }
}

export function recordRecentEvent(event: Pick<Event, "id" | "name" | "keyword" | "type" | "startDate" | "endDate" | "isSettled">): RecentEventEntry[] {
  const entry: RecentEventEntry = {
    id: event.id,
    name: event.name,
    keyword: event.keyword,
    type: normalizeEventType(event.type),
    startDate: event.startDate ?? null,
    endDate: event.endDate ?? null,
    isSettled: Boolean(event.isSettled),
    visitedAt: new Date().toISOString(),
  };
  const next = [entry, ...loadRecentEvents().filter((item) => item.id !== event.id)].slice(0, MAX_RECENT_EVENTS);
  if (isBrowserStorageAvailable()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // プライベートブラウズ等で保存できない場合は黙って無視する
    }
  }
  return next;
}

export function removeRecentEvent(eventId: number): RecentEventEntry[] {
  const next = loadRecentEvents().filter((item) => item.id !== eventId);
  if (isBrowserStorageAvailable()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}
