const STORAGE_KEY = "warikan-master:my-members:v1";

function isBrowserStorageAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function readMap(): Record<string, number> {
  if (!isBrowserStorageAvailable()) return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return {};
    const result: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === "number" && Number.isInteger(value) && value > 0) {
        result[key] = value;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writeMap(map: Record<string, number>): void {
  if (!isBrowserStorageAvailable()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function getMyMemberId(eventId: number): number | null {
  const map = readMap();
  return map[String(eventId)] ?? null;
}

export function setMyMemberId(eventId: number, memberId: number | null): void {
  const map = readMap();
  if (memberId === null) {
    delete map[String(eventId)];
  } else {
    map[String(eventId)] = memberId;
  }
  writeMap(map);
}
