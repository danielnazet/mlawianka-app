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

export function createTrainingDateTimePayload(
	date: Date | null,
): { starts_at: string; time: string } | null {
	if (!date || !Number.isFinite(date.getTime())) return null;

	const time = formatTrainingDateTime(date);
	if (!time) return null;

	return {
		starts_at: date.toISOString(),
		time,
	};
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

export function setScheduleTime(
	date: Date | null,
	hourText: string,
	fallbackDateKey: string,
): Date | null {
	const [hour, minute] = hourText.split(":").map(Number);
	const parts = date ? getWarsawParts(date) : null;
	return createWarsawDate(
		parts?.year ?? Number(fallbackDateKey.slice(0, 4)),
		parts?.month ?? Number(fallbackDateKey.slice(5, 7)),
		parts?.day ?? Number(fallbackDateKey.slice(8, 10)),
		hour,
		minute,
	);
}

export function setTrainingDateFromKey(
	dateKey: string,
	currentDate: Date | null,
	fallbackHour = "17:00",
): Date | null {
	const parsedTime = currentDate && Number.isFinite(currentDate.getTime())
		? getWarsawParts(currentDate)
		: null;
	const time = parsedTime
		? { hour: parsedTime.hour, minute: parsedTime.minute }
		: parseClock(fallbackHour);
	const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
	if (!match || !time) return null;

	return createWarsawDate(
		Number(match[1]),
		Number(match[2]),
		Number(match[3]),
		time.hour,
		time.minute,
	);
}

export function parseTrainingDateForForm(
	event: ScheduleEvent,
	fallbackDateKey: string,
): Date | null {
	const parsedDate = parseScheduleDate(event, "training");
	if (parsedDate) return parsedDate;

	const clock = parseClock(event.time ?? "");
	return clock
		? createScheduleDateFromKey(
			fallbackDateKey,
			clock.hour,
			clock.minute,
		)
		: null;
}

export function roundScheduleDateToHalfHour(date: Date): Date {
	const parts = getWarsawParts(date);
	if (!parts) return date;
	const targetMinute = parts.minute < 15 || parts.minute >= 45 ? 0 : 30;
	return (
		createWarsawDate(
			parts.year,
			parts.month,
			parts.day,
			parts.hour,
			targetMinute,
		) ?? date
	);
}

export function formatClockTime(date: Date | null): string {
	const parts = date ? getWarsawParts(date) : null;
	return parts
		? `${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`
		: "";
}
