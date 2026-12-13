import type { LinkMetadata } from "./api.ts";

// Mirrors the limits of FetchMetadata in api/internal/link/service.go.
const TITLE_MAX = 255;
const TITLE_MIN = 3;
const DESCRIPTION_MAX = 512;

export async function getActiveTab() {
	const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
	return tab;
}

// Reads the same tags as the API's metadata fetcher, in the same order, from
// the page as the browser has it. Text the user selected on the page takes
// precedence over the description tags.
export async function getTabMetadata(tabId: number): Promise<LinkMetadata> {
	try {
		const [injection] = await browser.scripting.executeScript({
			target: { tabId },
			func: () => {
				const content = (selector: string) =>
					document.querySelector<HTMLMetaElement>(selector)?.content ?? "";
				return {
					ogTitle: content('meta[property="og:title"]'),
					ogDescription: content('meta[property="og:description"]'),
					description: content('meta[name="description" i]'),
					title: document.title,
					selection: window.getSelection()?.toString() ?? "",
				};
			},
		});
		const page = injection?.result;
		if (!page) {
			return { title: "", description: "" };
		}

		const title = clean(firstNonEmpty(page.ogTitle, page.title), TITLE_MAX);
		return {
			title: [...title].length < TITLE_MIN ? "" : title,
			description: clean(
				firstNonEmpty(page.selection, page.ogDescription, page.description),
				DESCRIPTION_MAX,
			),
		};
	} catch {
		// Pages like the browser's own settings or extension stores can't be read.
		return { title: "", description: "" };
	}
}

function firstNonEmpty(...values: string[]) {
	return values.find((value) => value.trim() !== "") ?? "";
}

// Same as clean() in the API: control characters become spaces, whitespace
// collapses, and the text is cut to max characters (not UTF-16 code units).
function clean(value: string, max: number) {
	// oxlint-disable-next-line no-control-regex
	const text = value.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ");
	const collapsed = text.split(/\s+/).filter(Boolean).join(" ");
	const chars = [...collapsed];
	return chars.length > max ? chars.slice(0, max).join("").trim() : collapsed;
}

// Tabs are saved without reading the page, so the tab title stands in, or the
// URL when the title is too short, like Raycast's Quick Add Link.
export function titleFromTab(title: string | undefined, url: string) {
	const cleaned = clean(title ?? "", TITLE_MAX);
	return [...cleaned].length < TITLE_MIN
		? [...url].slice(0, TITLE_MAX).join("")
		: cleaned;
}

// Mirrors the backend's ValidateURL: only http/https, no embedded credentials.
export function isValidLinkUrl(value: string) {
	try {
		const parsed = new URL(value);
		return (
			(parsed.protocol === "http:" || parsed.protocol === "https:") &&
			!parsed.username &&
			!parsed.password
		);
	} catch {
		return false;
	}
}
