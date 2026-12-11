export type ScheduleKind = "training" | "match";

export interface ScheduleEvent {
	starts_at?: string | null;
	time?: string | null;
	match_date?: string | null;
}

const WARSAW_TIME_ZONE = "Europe/Warsaw";

const MONTHS_BY_NAME: Record<string, number> = {
	styczeń: 1,
	styczen: 1,
	stycznia: 1,
	luty: 2,
	lutego: 2,
	marzec: 3,
	marca: 3,
	kwiecień: 4,
	kwiecien: 4,
	kwietnia: 4,
	maj: 5,
	maja: 5,
	czerwiec: 6,
	czerwca: 6,
	lipiec: 7,
	lipca: 7,
	sierpień: 8,
	sierpien: 8,
	sierpnia: 8,
	wrzesień: 9,
	wrzesien: 9,
	września: 9,
	wrzesnia: 9,
	październik: 10,
	pazdziernik: 10,
	października: 10,
	pazdziernika: 10,
	listopad: 11,
	listopada: 11,
	grudzień: 12,
	grudzien: 12,
	grudnia: 12,
};

const DAY_NAMES = [
	"Niedziela",
	"Poniedziałek",
	"Wtorek",
	"Środa",
	"Czwartek",
	"Piątek",
	"Sobota",
];

const MONTH_NAMES_GENITIVE = [
	"stycznia",
	"lutego",
	"marca",
	"kwietnia",
	"maja",
	"czerwca",
	"lipca",
	"sierpnia",
	"września",
	"października",
	"listopada",
	"grudnia",
];

const MONTH_NAMES_NOMINATIVE = [
	"Styczeń",
	"Luty",
	"Marzec",
	"Kwiecień",
	"Maj",
	"Czerwiec",
	"Lipiec",
	"Sierpień",
	"Wrzesień",
	"Październik",
	"Listopad",
	"Grudzień",
];

export interface CalendarMonthDay {
	dateKey: string;
	day: number;
	isCurrentMonth: boolean;
}

export interface TrainingFormDateTime {
	dateKey: string;
	hour: string;
}

interface DateParts {
	year: number;
	month: number;
	day: number;
	hour: number;
	minute: number;
	second: number;
}

function hasValidDateParts(
	year: number,
	month: number,
	day: number,
	hour: number,
	minute: number,
): boolean {
	const date = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
	return (
		date.getUTCFullYear() === year &&
		date.getUTCMonth() === month - 1 &&
		date.getUTCDate() === day &&
		date.getUTCHours() === hour &&
		date.getUTCMinutes() === minute
	);
}

const warsawFormatter = new Intl.DateTimeFormat("pl-PL", {
	timeZone: WARSAW_TIME_ZONE,
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
	hour: "2-digit",
	minute: "2-digit",
	second: "2-digit",
	hourCycle: "h23",
	weekday: "short",
});

function getWarsawParts(date: Date): DateParts | null {
	if (!Number.isFinite(date.getTime())) return null;

	const values: Partial<DateParts> = {};
	for (const part of warsawFormatter.formatToParts(date)) {
		if (part.type === "year") values.year = Number(part.value);
		if (part.type === "month") values.month = Number(part.value);
		if (part.type === "day") values.day = Number(part.value);
		if (part.type === "hour") values.hour = Number(part.value);
		if (part.type === "minute") values.minute = Number(part.value);
		if (part.type === "second") values.second = Number(part.value);
	}

	if (
		values.year === undefined ||
		values.month === undefined ||
		values.day === undefined ||
		values.hour === undefined ||
		values.minute === undefined ||
		values.second === undefined
	) {
		return null;
	}

	return values as DateParts;
}

function createWarsawDate(
	year: number,
	month: number,
	day: number,
	hour = 0,
	minute = 0,
): Date | null {
	if (!hasValidDateParts(year, month, day, hour, minute)) return null;

	const desiredTimestamp = Date.UTC(year, month - 1, day, hour, minute, 0);
	let candidate = new Date(desiredTimestamp);

	for (let iteration = 0; iteration < 3; iteration++) {
		const parts = getWarsawParts(candidate);
		if (!parts) return null;
		const representedTimestamp = Date.UTC(
			parts.year,
			parts.month - 1,
			parts.day,
			parts.hour,
			parts.minute,
			parts.second,
		);
		const difference = desiredTimestamp - representedTimestamp;
		if (difference === 0) break;
		candidate = new Date(candidate.getTime() + difference);
	}

	const result = getWarsawParts(candidate);
	if (
		!result ||
		result.year !== year ||
		result.month !== month ||
		result.day !== day ||
		result.hour !== hour ||
		result.minute !== minute
	) {
		return null;
	}

	return candidate;
}

function parseClock(value: string): { hour: number; minute: number } | null {
	const match = value.match(/(?:^|\D)([01]?\d|2[0-3]):([0-5]\d)(?:\D|$)/);
	if (!match) return null;
	return { hour: Number(match[1]), minute: Number(match[2]) };
}

function parseIsoTimestamp(value: string): Date | null {
	const zonedIso = value.match(
		/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:\d{2})$/i,
	);
	if (zonedIso) {
		if (!hasValidDateParts(
			Number(zonedIso[1]),
			Number(zonedIso[2]),
			Number(zonedIso[3]),
			Number(zonedIso[4]),
			Number(zonedIso[5]),
		)) {
			return null;
		}
		const parsed = new Date(value);
		return Number.isFinite(parsed.getTime()) ? parsed : null;
	}

	const localIso = value.match(
		/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d{1,6})?)?)?$/,
	);
	if (!localIso) return null;

	return createWarsawDate(
		Number(localIso[1]),
		Number(localIso[2]),
		Number(localIso[3]),
		localIso[4] ? Number(localIso[4]) : 0,
		localIso[5] ? Number(localIso[5]) : 0,
	);
}

export function parseLegacyTrainingTime(
	value: string | null | undefined,
	referenceYear = getWarsawParts(new Date())?.year ?? new Date().getFullYear(),
): Date | null {
	const text = value?.trim();
	if (!text) return null;

	const isoDate = parseIsoTimestamp(text);
	if (isoDate) return isoDate;

	const numericDate = text.match(
		/(\d{1,2})([./])(\d{1,2})\2(\d{4})/,
	);
	if (numericDate) {
		const time = parseClock(text);
		if (/\d{1,2}:\d{2}/.test(text) && !time) return null;
		return createWarsawDate(
			Number(numericDate[4]),
			Number(numericDate[3]),
			Number(numericDate[1]),
			time?.hour ?? 0,
			time?.minute ?? 0,
		);
	}

	const polishDate = text.match(
		/(\d{1,2})\s+([A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]+)(?:\s+(\d{4}))?/,
	);
	const time = parseClock(text);
	if (!polishDate || !time) return null;

	const month = MONTHS_BY_NAME[polishDate[2].toLowerCase()];
	if (!month) return null;

	return createWarsawDate(
		Number(polishDate[3] || referenceYear),
		month,
		Number(polishDate[1]),
		time.hour,
		time.minute,
	);
}

export function parseScheduleDate(
	event: ScheduleEvent,
	kind: ScheduleKind,
	referenceYear?: number,
): Date | null {
	const timestamp = kind === "match" ? event.match_date : event.starts_at;
	if (timestamp) {
		const parsed = new Date(timestamp);
		if (Number.isFinite(parsed.getTime())) return parsed;
	}

	return kind === "training"
		? parseLegacyTrainingTime(event.time, referenceYear)
		: null;
}

export function getScheduleDateKey(date: Date | null): string | null {
	const parts = date ? getWarsawParts(date) : null;
	if (!parts) return null;
	return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function isValidDateKey(dateKey: string): boolean {
	const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
	if (!match) return false;
	return hasValidDateParts(
		Number(match[1]),
		Number(match[2]),
		Number(match[3]),
		0,
		0,
	);
}

function parseDateKey(dateKey: string): {
	year: number;
	month: number;
	day: number;
} | null {
	const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
	if (!match || !isValidDateKey(dateKey)) return null;
	return {
		year: Number(match[1]),
		month: Number(match[2]),
		day: Number(match[3]),
	};
}

function getLastSundayUtc(year: number, month: number): number {
	const lastDay = new Date(Date.UTC(year, month, 0));
	return lastDay.getUTCDate() - lastDay.getUTCDay();
}

function getWarsawOffsetMinutes(timestamp: number): number {
	const date = new Date(timestamp);
	const year = date.getUTCFullYear();
	const dstStart = Date.UTC(
		year,
		2,
		getLastSundayUtc(year, 3),
		1,
		0,
		0,
	);
	const dstEnd = Date.UTC(
		year,
		9,
		getLastSundayUtc(year, 10),
		1,
		0,
		0,
	);
	return timestamp >= dstStart && timestamp < dstEnd ? 120 : 60;
}

export function getWarsawWallClock(
	date: Date,
): TrainingFormDateTime | null {
	if (!Number.isFinite(date.getTime())) return null;
	let offset = 60;
	for (let iteration = 0; iteration < 2; iteration++) {
		offset = getWarsawOffsetMinutes(date.getTime() + offset * 60_000);
	}
	const local = new Date(date.getTime() + offset * 60_000);
	return {
		dateKey: `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, "0")}-${String(local.getUTCDate()).padStart(2, "0")}`,
		hour: `${String(local.getUTCHours()).padStart(2, "0")}:${String(local.getUTCMinutes()).padStart(2, "0")}`,
	};
}

export function formatTrainingDateTimeFromForm(
	dateKey: string,
	hour: string,
): string {
	const date = parseDateKey(dateKey);
	const clock = parseClock(hour);
	if (!date || !clock) return "";
	const weekday = new Date(Date.UTC(
		date.year,
		date.month - 1,
		date.day,
	)).getUTCDay();
	return `${DAY_NAMES[weekday]}, ${date.day} ${MONTH_NAMES_GENITIVE[date.month - 1]} ${date.year} ${hour}`;
}

export function createTrainingDateTimePayloadFromForm(
	dateKey: string,
	hour: string,
): { starts_at: string; time: string } | null {
	const date = parseDateKey(dateKey);
	const clock = parseClock(hour);
	if (!date || !clock) return null;

	const wallTimestamp = Date.UTC(
		date.year,
		date.month - 1,
		date.day,
		clock.hour,
		clock.minute,
		0,
		0,
	);
	let offset = 60;
	for (let iteration = 0; iteration < 2; iteration++) {
		offset = getWarsawOffsetMinutes(wallTimestamp - offset * 60_000);
	}
	const startsAt = new Date(wallTimestamp - offset * 60_000);
	const time = formatTrainingDateTimeFromForm(dateKey, hour);
	if (!time || !Number.isFinite(startsAt.getTime())) return null;

	return { starts_at: startsAt.toISOString(), time };
}

export function getCalendarMonthKey(dateKey: string): string | null {
	return /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(dateKey)
		? dateKey.slice(0, 7)
		: null;
}

export function shiftCalendarMonth(
	monthKey: string,
	direction: -1 | 1,
): string | null {
	const match = monthKey.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
	if (!match) return null;

	const shifted = new Date(Date.UTC(
		Number(match[1]),
		Number(match[2]) - 1 + direction,
		1,
	));
	return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function formatCalendarMonthLabel(monthKey: string): string {
	const match = monthKey.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
	if (!match) return "";
	return `${MONTH_NAMES_NOMINATIVE[Number(match[2]) - 1]} ${match[1]}`;
}

export function getCalendarMonthDays(
	monthKey: string,
): CalendarMonthDay[] | null {
	const match = monthKey.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
	if (!match) return null;

	const year = Number(match[1]);
	const month = Number(match[2]) - 1;
	const firstDay = new Date(Date.UTC(year, month, 1));
	const mondayIndex = (firstDay.getUTCDay() + 6) % 7;
	const gridStart = new Date(Date.UTC(year, month, 1 - mondayIndex));

	return Array.from({ length: 42 }, (_, index) => {
		const day = new Date(gridStart);
		day.setUTCDate(gridStart.getUTCDate() + index);
		return {
			dateKey: `${day.getUTCFullYear()}-${String(day.getUTCMonth() + 1).padStart(2, "0")}-${String(day.getUTCDate()).padStart(2, "0")}`,
			day: day.getUTCDate(),
			isCurrentMonth: day.getUTCMonth() === month,
		};
	});
}

export function getEventDateKey(
	event: ScheduleEvent,
	kind: ScheduleKind,
	referenceYear?: number,
): string | null {
	return getScheduleDateKey(parseScheduleDate(event, kind, referenceYear));
}

export function compareScheduleDates(
	left: ScheduleEvent,
	right: ScheduleEvent,
	kind: ScheduleKind,
	direction: "asc" | "desc" = "asc",
): number {
	const leftDate = parseScheduleDate(left, kind);
	const rightDate = parseScheduleDate(right, kind);

	if (!leftDate) return rightDate ? 1 : 0;
	if (!rightDate) return -1;
	const difference = leftDate.getTime() - rightDate.getTime();
	return direction === "asc" ? difference : -difference;
}

export function formatTrainingDateTime(date: Date): string {
	const parts = getWarsawParts(date);
	if (!parts) return "";
	const weekday = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
	return `${DAY_NAMES[weekday]}, ${parts.day} ${MONTH_NAMES_GENITIVE[parts.month - 1]} ${parts.year} ${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`;
}

export function formatScheduleDateTime(
	event: ScheduleEvent,
	kind: ScheduleKind,
	fallback = "",
): string {
	const date = parseScheduleDate(event, kind);
	if (!date) return fallback;
	if (kind === "training") return formatTrainingDateTime(date);

	const parts = getWarsawParts(date);
	if (!parts) return fallback;
	return `${String(parts.day).padStart(2, "0")}.${String(parts.month).padStart(2, "0")}, ${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`;
}

export function createScheduleDateFromKey(
	dateKey: string,
	hour: number,
	minute: number,
): Date | null {
	const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
	if (!match) return null;
	return createWarsawDate(
		Number(match[1]),
		Number(match[2]),
		Number(match[3]),
		hour,
		minute,
	);
}

export function parseTrainingDateForForm(
	event: ScheduleEvent,
	fallbackDateKey: string,
): TrainingFormDateTime | null {
	if (event.starts_at) {
		const parsed = new Date(event.starts_at);
		const value = getWarsawWallClock(parsed);
		if (value) return value;
	}

	const text = event.time?.trim() ?? "";
	const clock = parseClock(text);
	if (!clock) return null;
	const hour = `${String(clock.hour).padStart(2, "0")}:${String(clock.minute).padStart(2, "0")}`;

	const explicitTimestamp = text.match(
		/^(\d{4}-\d{2}-\d{2})[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i,
	);
	if (explicitTimestamp) {
		const wallClock = getWarsawWallClock(new Date(text));
		return wallClock ?? { dateKey: fallbackDateKey, hour };
	}

	const isoDate = text.match(/^(\d{4}-\d{2}-\d{2})(?:[T ]|$)/);
	if (isoDate && isValidDateKey(isoDate[1])) {
		return { dateKey: isoDate[1], hour };
	}

	const numericDate = text.match(
		/(\d{1,2})([./])(\d{1,2})\2(\d{4})/,
	);
	if (numericDate) {
		const dateKey = `${numericDate[4]}-${numericDate[3].padStart(2, "0")}-${numericDate[1].padStart(2, "0")}`;
		return isValidDateKey(dateKey) ? { dateKey, hour } : null;
	}

	const polishDate = text.match(
		/(\d{1,2})\s+([A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]+)(?:\s+(\d{4}))?/,
	);
	if (polishDate) {
		const month = MONTHS_BY_NAME[polishDate[2].toLowerCase()];
		const fallbackYear = Number(fallbackDateKey.slice(0, 4));
		const dateKey = `${polishDate[3] ?? fallbackYear}-${String(month ?? 0).padStart(2, "0")}-${polishDate[1].padStart(2, "0")}`;
		return isValidDateKey(dateKey) ? { dateKey, hour } : null;
	}

	return { dateKey: fallbackDateKey, hour };
}
