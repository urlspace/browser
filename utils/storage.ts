import { storage } from "wxt/utils/storage";

export const tokenItem = storage.defineItem<string>("local:token", {
	fallback: "",
});

export const favouriteByDefaultItem = storage.defineItem<boolean>(
	"local:favouriteByDefault",
	{ fallback: false },
);

export type LinkDraft = {
	title: string;
	description: string;
	collection: string;
	newCollectionName: string;
	tagsText: string;
	favourite: boolean;
	forLater: boolean;
};

// Kept in session storage, so drafts are gone once the browser quits.
export function linkDraftItem(url: string) {
	return storage.defineItem<LinkDraft>(
		`session:linkDraft:${encodeURIComponent(url)}`,
	);
}

export const forLaterByDefaultItem = storage.defineItem<boolean>(
	"local:forLaterByDefault",
	{ fallback: false },
);
