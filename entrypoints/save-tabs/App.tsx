import { useEffect, useRef, useState } from "react";

import { ButtonBiggie } from "@/components/Button/Button.tsx";
import Form, { type SubmitHelpers } from "@/components/Form/Form.tsx";
import Heading from "@/components/Heading/Heading.tsx";
import Stack from "@/components/Stack/Stack.tsx";
import {
	createCollection,
	createLink,
	errorMessage,
	getStats,
	isUnauthorized,
	listCollections,
	type NamedItem,
} from "@/utils/api.ts";
import { isValidLinkUrl, titleFromTab } from "@/utils/page-metadata.ts";
import {
	favouriteByDefaultItem,
	forLaterByDefaultItem,
	tokenItem,
} from "@/utils/storage.ts";

import styles from "./App.module.css";

// Cloudflare allows 100 API requests per 30 seconds. Each batch stays under
// that, leaving room for the /me and collection requests.
const BATCH_SIZE = 90;
const BATCH_INTERVAL_MS = 30_000;

type TabLink = { url: string; title: string };

type View = "loading" | "no-token" | "error" | "permission" | "form";

function defaultCollectionName(date: Date) {
	const pad = (value: number) => String(value).padStart(2, "0");
	return `Tabs ${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}, ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function normalizeName(name: string) {
	return name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

function wait(ms: number) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function App() {
	const [view, setView] = useState<View>("loading");
	const [tabs, setTabs] = useState<TabLink[]>([]);
	const [selectedUrls, setSelectedUrls] = useState<Set<string>>(new Set());
	const [collectionName, setCollectionName] = useState(() =>
		defaultCollectionName(new Date()),
	);
	const [collections, setCollections] = useState<NamedItem[]>([]);
	const [failedTabs, setFailedTabs] = useState<TabLink[]>([]);
	const [progress, setProgress] = useState("");
	// Reused on retry, so only the failed links are saved again.
	const createdCollection = useRef<NamedItem>(undefined);

	async function loadTabs() {
		const windowTabs = await browser.tabs.query({ currentWindow: true });
		const seen = new Set<string>();
		const links: TabLink[] = [];
		for (const tab of windowTabs) {
			if (!tab.url || !isValidLinkUrl(tab.url) || seen.has(tab.url)) {
				continue;
			}
			seen.add(tab.url);
			links.push({ url: tab.url, title: titleFromTab(tab.title, tab.url) });
		}
		setTabs(links);
		setSelectedUrls(new Set(links.map((link) => link.url)));
		setView("form");
	}

	useEffect(() => {
		void (async () => {
			if (!(await tokenItem.getValue())) {
				setView("no-token");
				return;
			}
			try {
				setCollections(await listCollections());
			} catch (error) {
				setView(isUnauthorized(error) ? "no-token" : "error");
				return;
			}
			if (await browser.permissions.contains({ permissions: ["tabs"] })) {
				await loadTabs();
			} else {
				setView("permission");
			}
		})();
	}, []);

	async function requestPermission() {
		if (await browser.permissions.request({ permissions: ["tabs"] })) {
			await loadTabs();
		}
	}

	function toggleTab(url: string, checked: boolean) {
		const next = new Set(selectedUrls);
		if (checked) {
			next.add(url);
		} else {
			next.delete(url);
		}
		setSelectedUrls(next);
	}

	async function handleSubmit({ setError }: SubmitHelpers) {
		const linksToSave =
			failedTabs.length > 0
				? failedTabs
				: tabs.filter((tab) => selectedUrls.has(tab.url));
		if (linksToSave.length === 0) {
			setError("Select at least one tab.");
			return;
		}

		const name = collectionName.trim();
		if (!createdCollection.current) {
			const nameLength = [...name].length;
			if (nameLength < 2 || nameLength > 128) {
				setError("Collection name must be between 2 and 128 characters.");
				return;
			}
			if (
				collections.some((c) => normalizeName(c.name) === normalizeName(name))
			) {
				setError("You already have a collection with that name.");
				return;
			}
		}

		try {
			const stats = await getStats();
			if (
				!createdCollection.current &&
				stats.collectionsLimit !== null &&
				stats.collectionsCount >= stats.collectionsLimit
			) {
				setError(
					"You've reached the collection limit on a free account. Delete a collection or upgrade your account.",
				);
				return;
			}
			if (
				stats.linksLimit !== null &&
				stats.linksCount + linksToSave.length > stats.linksLimit
			) {
				const remaining = Math.max(stats.linksLimit - stats.linksCount, 0);
				setError(
					`Saving ${linksToSave.length} links would take you over the free account limit of ${stats.linksLimit} links. You can save ${remaining} more. Untick some tabs or upgrade your account.`,
				);
				return;
			}

			createdCollection.current ??= await createCollection(name);
			const collectionId = createdCollection.current.id;
			const [favourite, forLater] = await Promise.all([
				favouriteByDefaultItem.getValue(),
				forLaterByDefaultItem.getValue(),
			]);

			const failed: TabLink[] = [];
			for (let start = 0; start < linksToSave.length; start += BATCH_SIZE) {
				if (start > 0) {
					setProgress(
						"Waiting 30 seconds before the next batch to stay within the rate limit…",
					);
					await wait(BATCH_INTERVAL_MS);
				}
				const batch = linksToSave.slice(start, start + BATCH_SIZE);
				setProgress(
					`Saving ${start + 1}–${start + batch.length} of ${linksToSave.length}…`,
				);
				const results = await Promise.allSettled(
					batch.map((tab) =>
						createLink({
							url: tab.url,
							title: tab.title,
							description: "",
							collectionId,
							tags: [],
							favourite,
							forLater,
						}),
					),
				);
				results.forEach((result, index) => {
					if (result.status === "rejected") {
						failed.push(batch[index]!);
					}
				});
			}
			setProgress("");

			if (failed.length > 0) {
				setFailedTabs(failed);
				setError(
					`${failed.length} of ${linksToSave.length} links couldn't be saved. Try again to save only those.`,
				);
				return;
			}

			const currentTab = await browser.tabs.getCurrent();
			if (currentTab?.id !== undefined) {
				await browser.tabs.remove(currentTab.id);
			}
		} catch (error) {
			setProgress("");
			if (isUnauthorized(error)) {
				setView("no-token");
				return;
			}
			setError(errorMessage(error));
		}
	}

	if (view === "loading") {
		return null;
	}

	if (view === "no-token") {
		return (
			<Stack>
				<Heading level={1} text="Save all tabs" bg="bg" />
				<p>Add a valid API token in the extension settings first.</p>
				<ButtonBiggie
					text="Open settings"
					onClick={() => void browser.runtime.openOptionsPage()}
				/>
			</Stack>
		);
	}

	if (view === "error") {
		return (
			<Stack>
				<Heading level={1} text="Save all tabs" bg="bg" />
				<p role="alert">
					Could not load your collections. Reload the page to try again.
				</p>
			</Stack>
		);
	}

	if (view === "permission") {
		return (
			<Stack>
				<Heading level={1} text="Save all tabs" bg="bg" />
				<p>
					To list the tabs in this window, url.space needs access to your tabs.
					It reads their titles and addresses only when you use Save all tabs.
				</p>
				<ButtonBiggie text="Allow access to tabs" onClick={requestPermission} />
			</Stack>
		);
	}

	const isLocked = !!createdCollection.current;

	return (
		<Stack>
			<Heading level={1} text="Save all tabs" bg="bg" />
			{tabs.length === 0 ? (
				<p>There are no web pages open in this window.</p>
			) : (
				<Form onSubmit={handleSubmit}>
					<Form.Input
						label="Collection name"
						name="collection-name"
						type="text"
						required
						minLength={2}
						maxLength={128}
						pattern="[^\p{Cc}]{2,128}"
						disabled={isLocked}
						value={collectionName}
						onChange={setCollectionName}
					/>
					<p>
						{selectedUrls.size} of {tabs.length} tabs selected
					</p>
					<div className={styles.tabs}>
						{tabs.map((tab, index) => (
							<Form.Checkbox
								key={tab.url}
								label={tab.title}
								name={`tab-${index}`}
								disabled={isLocked}
								value={selectedUrls.has(tab.url)}
								onChange={(checked) => toggleTab(tab.url, checked)}
							/>
						))}
					</div>
					{progress ? <p role="status">{progress}</p> : null}
					<Form.Submit
						text={
							failedTabs.length > 0
								? `Retry ${failedTabs.length} links`
								: `Save ${selectedUrls.size} tabs`
						}
						textLoading="Saving..."
					/>
				</Form>
			)}
		</Stack>
	);
}
