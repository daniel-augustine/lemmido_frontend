import { useSyncExternalStore } from "react";

// Services have to be booked at least this long before they start
export const MIN_NOTICE_HOURS = 48;

// YYYY-MM-DD in the user's own timezone, the format booking forms submit
export function toDateInputValue(date: Date) {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// The reverse of toDateInputValue: midnight of that day, local time
export function parseDateInputValue(value: string) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
}

// Pickup times are on the hour in India time, which is always UTC+05:30
const HOUR_MS = 60 * 60 * 1000;
const IST_OFFSET_MS = 5.5 * HOUR_MS;

// The first day (YYYY-MM-DD, India time) that still has a pickup time outside the
// notice period: the day of the first IST full hour at least MIN_NOTICE_HOURS away.
// So a day whose last slot (23:00) is already inside the notice period is skipped.
export function earliestBookingDate(now = Date.now()) {
    const earliestIst = now + MIN_NOTICE_HOURS * HOUR_MS + IST_OFFSET_MS;
    const firstSlotIst = Math.ceil(earliestIst / HOUR_MS) * HOUR_MS;
    // Shifted by the offset, the UTC fields read as India time
    return new Date(firstSlotIst).toISOString().slice(0, 10);
}

// Re-checks every minute, so a page left open stops offering a day once its
// last slot falls inside the notice period
function subscribeToClock(onChange: () => void) {
    const timer = setInterval(onChange, 60 * 1000);
    return () => clearInterval(timer);
}

// The first day booking calendars allow. Undefined during server rendering, so the
// calendar only renders in the browser.
export function useEarliestBookingDate() {
    return useSyncExternalStore(subscribeToClock, () => earliestBookingDate(), () => undefined);
}
