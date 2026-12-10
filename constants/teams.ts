import { Team } from "../types";

const normalizeTeamName = (name: string) =>
	name
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/ł/g, "l")
		.toLowerCase();

export const isSeniorTeam = (team: Pick<Team, "name">): boolean => {
	const name = normalizeTeamName(team.name);
	return (
		/\bsenior/.test(name) ||
		name.includes("glown") ||
		/\bpierwsz[a-z]*\s+zespol/.test(name) ||
		/\bi\s+zespol/.test(name)
	);
};

export const isActiveAcademyTeam = (
	team: Pick<Team, "name" | "is_active">,
): boolean => team.is_active !== false && !isSeniorTeam(team);

export const getTeamShortName = (team: Pick<Team, "name">): string => {
	const match = team.name.match(/(?:^|[^a-z0-9])u[\s-]*([0-9]+)(?![0-9])/i);
	return match ? `U-${match[1]}` : team.name;
};

export const AGE_GROUP_MAPPING = [
	{ minAge: 3, maxAge: 8, teamNumber: 8 },
	{ minAge: 9, maxAge: 10, teamNumber: 10 },
	{ minAge: 11, maxAge: 12, teamNumber: 12 },
	{ minAge: 13, maxAge: 15, teamNumber: 14 },
];

export const findTeamIdByAge = (ageNum: number, teamsList: Team[]): number | null => {
	const ageGroup = AGE_GROUP_MAPPING.find(
		(group) => ageNum >= group.minAge && ageNum <= group.maxAge,
	);

	if (!ageGroup || !Number.isInteger(ageNum)) {
		return null;
	}

	const matches = teamsList.filter((team) => {
		const match = team.name.match(/(?:^|[^a-z0-9])u[\s-]*([0-9]+)(?![0-9])/i);
		return match !== null && Number.parseInt(match[1], 10) === ageGroup.teamNumber;
	});

	return matches.length === 1 ? matches[0].id : null;
};

export const getAgeFromBirthYear = (
	birthYear: number,
	currentYear = new Date().getFullYear(),
): number | null => {
	return Number.isInteger(birthYear) && birthYear >= 1900 && birthYear <= currentYear
		? currentYear - birthYear
		: null;
};

export const findTeamIdByBirthYear = (
	birthYear: number,
	teamsList: Team[],
	currentYear = new Date().getFullYear(),
): number | null => {
	const age = getAgeFromBirthYear(birthYear, currentYear);
	return age === null ? null : findTeamIdByAge(age, teamsList);
};

export const parseBirthYear = (
	input: string,
	minAge: number,
	maxAge: number,
	currentYear = new Date().getFullYear(),
): number | null => {
	if (!/^\d{4}$/.test(input.trim())) {
		return null;
	}

	const birthYear = Number.parseInt(input, 10);
	const age = getAgeFromBirthYear(birthYear, currentYear);
	return age !== null && age >= minAge && age <= maxAge ? birthYear : null;
};

export const getAgeFromInput = (input: string): number | null => {
	const val = parseInt(input.trim(), 10);
	if (Number.isNaN(val)) return null;
	const currentYear = new Date().getFullYear();
	if (val >= 1900 && val <= currentYear) {
		return currentYear - val;
	}
	if (val > 0 && val < 100) {
		return val;
	}
	return null;
};
