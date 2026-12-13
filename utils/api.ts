import { tokenItem } from "./storage.ts";

const API_URL = "https://api.url.space/v1";

type SuccessResponse<T> = { status: "ok"; data: T };
type ErrorResponse = { status: "error"; data: string };

export type NamedItem = { id: string; name: string };

export type LinkMetadata = { title: string; description: string };

export type LinkInput = {
	url: string;
	title: string;
	description: string;
	collectionId?: string;
	tags: string[];
	favourite: boolean;
	forLater: boolean;
};

export class ApiError extends Error {
	constructor(
		message: string,
		readonly status: number,
	) {
		super(message);
		this.name = "ApiError";
	}
}

async function request<T>(
	path: string,
	init: RequestInit = {},
	token?: string,
): Promise<T> {
	const apiToken = token ?? (await tokenItem.getValue());

	const res = await fetch(`${API_URL}${path}`, {
		...init,
		headers: {
			Accept: "application/json",
			...(init.body ? { "Content-Type": "application/json" } : {}),
			Authorization: `Bearer ${apiToken}`,
		},
	});

	const body = (await res.json().catch(() => null)) as
		| SuccessResponse<T>
		| ErrorResponse
		| null;

	if (!res.ok || body?.status !== "ok") {
		const message =
			body?.status === "error"
				? body.data
				: `Request failed with status ${res.status}`;
		throw new ApiError(message, res.status);
	}

	return body.data;
}

export function isUnauthorized(error: unknown) {
	return error instanceof ApiError && error.status === 401;
}

export function errorMessage(error: unknown) {
	if (!(error instanceof ApiError)) {
		return "Something went wrong. Try again in a moment.";
	}
	switch (error.status) {
		case 401:
			return "Invalid API token.";
		case 403:
			if (error.message === "link limit reached") {
				return "You've reached the link limit on a free account. Delete some links or upgrade your account.";
			}
			if (error.message === "tag limit reached") {
				return "You've reached the tag limit on a free account. Use existing tags, delete unused ones, or upgrade your account.";
			}
			if (error.message === "collection limit reached") {
				return "You've reached the collection limit on a free account. Delete a collection or upgrade your account.";
			}
			return "Something went wrong. Try again in a moment.";
		case 409:
			return "You already have a collection with that name.";
		case 429:
			return "Too many attempts. Try again in a moment.";
		default:
			return "Something went wrong. Try again in a moment.";
	}
}

export type Stats = {
	linksCount: number;
	linksLimit: number | null;
	collectionsCount: number;
	collectionsLimit: number | null;
	tagsCount: number;
	tagsLimit: number | null;
};

export async function getStats() {
	const { stats } = await request<{ stats: Stats }>("/me");
	return stats;
}

export async function verifyToken(token: string) {
	await request<unknown>("/me", {}, token);
}

export function listCollections() {
	return request<NamedItem[]>("/collections");
}

export function listTags() {
	return request<NamedItem[]>("/tags");
}

export function createCollection(name: string) {
	return request<NamedItem>("/collections", {
		method: "POST",
		body: JSON.stringify({
			name,
			description: "",
			public: false,
			slug: crypto.randomUUID(),
		}),
	});
}

export async function createLink(input: LinkInput) {
	await request<unknown>("/links", {
		method: "POST",
		body: JSON.stringify(input),
	});
}
