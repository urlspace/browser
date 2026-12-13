import { useEffect, useRef, useState } from "react";

import Form, { type SubmitHelpers } from "@/components/Form/Form.tsx";
import {
	createCollection,
	createLink,
	errorMessage,
	isUnauthorized,
	listCollections,
	listTags,
	type NamedItem,
} from "@/utils/api.ts";
import {
	getActiveTab,
	getTabMetadata,
	isValidLinkUrl,
} from "@/utils/page-metadata.ts";
import {
	favouriteByDefaultItem,
	forLaterByDefaultItem,
	linkDraftItem,
} from "@/utils/storage.ts";

// Select value for "New collection"; collection ids are UUIDs, so it can't clash.
const NEW_COLLECTION = "new";
const MAX_TAGS_PER_LINK = 10;
const TAG_NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function normalizeName(name: string) {
	return name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

export default function FormLink({
	onUnauthorized,
}: {
	onUnauthorized: () => void;
}) {
	// undefined while the tab is read, "" when the tab isn't a web page.
	const [url, setUrl] = useState<string>();
	const [title, setTitle] = useState("");
	const [description, setDescription] = useState("");
	const [collection, setCollection] = useState("");
	const [newCollectionName, setNewCollectionName] = useState("");
	const [tagsText, setTagsText] = useState("");
	const [favourite, setFavourite] = useState(false);
	const [forLater, setForLater] = useState(false);
	const [collections, setCollections] = useState<NamedItem[]>([]);
	const [tags, setTags] = useState<NamedItem[]>([]);
	const [isLoaded, setIsLoaded] = useState(false);
	const [loadError, setLoadError] = useState(false);
	const [initError, setInitError] = useState(false);
	// Reused on retry so a failed link save doesn't create the collection twice.
	const createdCollection = useRef<NamedItem>(undefined);
	// Set once the user changes a field, so untouched forms aren't kept as drafts.
	const isEdited = useRef(false);

	function edited<T>(setter: (value: T) => void) {
		return (value: T) => {
			isEdited.current = true;
			setter(value);
		};
	}

	// The popup closes as soon as it loses focus, so typed values are kept
	// until the link is added.
	useEffect(() => {
		if (!url || !isEdited.current) {
			return;
		}
		void linkDraftItem(url).setValue({
			title,
			description,
			collection,
			newCollectionName,
			tagsText,
			favourite,
			forLater,
		});
	}, [
		url,
		title,
		description,
		collection,
		newCollectionName,
		tagsText,
		favourite,
		forLater,
	]);

	useEffect(() => {
		Promise.all([listCollections(), listTags()])
			.then(([collections, tags]) => {
				setCollections(collections);
				setTags(tags);
				setIsLoaded(true);
			})
			.catch((error: unknown) => {
				if (isUnauthorized(error)) {
					onUnauthorized();
					return;
				}
				setLoadError(true);
			});

		void (async () => {
			try {
				const [favouriteByDefault, forLaterByDefault, tab] = await Promise.all([
					favouriteByDefaultItem.getValue(),
					forLaterByDefaultItem.getValue(),
					getActiveTab(),
				]);

				const tabUrl = tab?.url;
				if (tab?.id === undefined || !tabUrl || !isValidLinkUrl(tabUrl)) {
					setUrl("");
					return;
				}

				const draft = await linkDraftItem(tabUrl).getValue();
				if (draft) {
					isEdited.current = true;
					setTitle(draft.title);
					setDescription(draft.description);
					setCollection(draft.collection);
					setNewCollectionName(draft.newCollectionName);
					setTagsText(draft.tagsText);
					setFavourite(draft.favourite);
					setForLater(draft.forLater);
				} else {
					const metadata = await getTabMetadata(tab.id);
					setTitle(metadata.title);
					setDescription(metadata.description);
					setFavourite(favouriteByDefault);
					setForLater(forLaterByDefault);
				}
				setUrl(tabUrl);
			} catch {
				setInitError(true);
			}
		})();
	}, []);

	async function handleSubmit({ setError }: SubmitHelpers) {
		if (!url) {
			return;
		}

		const trimmedTitle = title.trim();
		const titleLength = [...trimmedTitle].length;
		if (titleLength < 3 || titleLength > 255) {
			setError("Title must be between 3 and 255 characters.");
			return;
		}

		const trimmedDescription = description.trim();
		if ([...trimmedDescription].length > 512) {
			setError("Description must be at most 512 characters.");
			return;
		}

		const tagNames = [
			...new Set(tagsText.toLowerCase().split(/\s+/).filter(Boolean)),
		];
		if (tagNames.length > MAX_TAGS_PER_LINK) {
			setError(`A link can have at most ${MAX_TAGS_PER_LINK} tags.`);
			return;
		}
		const invalidTag = tagNames.find(
			(tag) => tag.length < 2 || tag.length > 50 || !TAG_NAME_PATTERN.test(tag),
		);
		if (invalidTag) {
			setError(
				`“${invalidTag}” isn't a valid tag. Use 2–50 letters a–z, numbers and single hyphens between words.`,
			);
			return;
		}

		const trimmedCollectionName = newCollectionName.trim();
		const isNewCollection = collection === NEW_COLLECTION;
		const reusableCollection =
			createdCollection.current &&
			normalizeName(createdCollection.current.name) ===
				normalizeName(trimmedCollectionName)
				? createdCollection.current
				: undefined;
		if (isNewCollection && !reusableCollection) {
			const nameLength = [...trimmedCollectionName].length;
			if (nameLength < 2 || nameLength > 128) {
				setError("Collection name must be between 2 and 128 characters.");
				return;
			}
			if (
				collections.some(
					(c) => normalizeName(c.name) === normalizeName(trimmedCollectionName),
				)
			) {
				setError("You already have a collection with that name.");
				return;
			}
		}

		try {
			let collectionId: string | undefined;
			if (isNewCollection) {
				createdCollection.current =
					reusableCollection ?? (await createCollection(trimmedCollectionName));
				collectionId = createdCollection.current.id;
			} else if (collection) {
				collectionId = collection;
			}

			await createLink({
				url,
				title: trimmedTitle,
				description: trimmedDescription,
				collectionId,
				tags: tagNames,
				favourite,
				forLater,
			});

			await linkDraftItem(url).removeValue();
			window.close();
		} catch (error) {
			if (isUnauthorized(error)) {
				onUnauthorized();
				return;
			}
			setError(errorMessage(error));
		}
	}

	if (initError) {
		return (
			<p role="alert">Something went wrong. Close this popup and try again.</p>
		);
	}

	if (loadError) {
		return (
			<p role="alert">
				Could not load your collections and tags. Close this popup and try
				again.
			</p>
		);
	}

	if (url === undefined) {
		return null;
	}

	if (!url) {
		return <p>Only web pages can be added to url.space.</p>;
	}

	if (!isLoaded) {
		return null;
	}

	return (
		<Form onSubmit={handleSubmit}>
			<Form.Input
				label="Title"
				name="title"
				type="text"
				autoFocus
				required
				minLength={3}
				maxLength={255}
				pattern="[^\p{Cc}]{3,255}"
				placeholder="Responsive Web Design"
				value={title}
				onChange={edited(setTitle)}
			/>
			<Form.Input
				label="Description"
				name="description-link"
				type="text"
				maxLength={512}
				pattern="[^\p{Cc}]{0,512}"
				placeholder="Ethan Marcotte advocates we shift our design thinking to appropriate these constraints: using fluid grids, flexible images, and media queries."
				value={description}
				onChange={edited(setDescription)}
			/>
			<Form.Select
				label="Collection"
				name="collection"
				placeholder="No collection"
				value={collection}
				onChange={edited(setCollection)}
				options={[
					...(collections.length > 0 ? ["hr" as const] : []),
					...collections.map((c) => ({ name: c.name, value: c.id })),
					"hr" as const,
					{ name: "New collection", value: NEW_COLLECTION },
				]}
			/>
			{collection === NEW_COLLECTION ? (
				<Form.Input
					label="New collection name"
					name="new-collection-name"
					type="text"
					required
					minLength={2}
					maxLength={128}
					pattern="[^\p{Cc}]{2,128}"
					placeholder="Keto recipes"
					value={newCollectionName}
					onChange={edited(setNewCollectionName)}
				/>
			) : null}
			<Form.TagsInput
				label="Tags (space separated)"
				name="tags"
				onChange={edited(setTagsText)}
				options={tags.map((tag) => tag.name)}
				placeholder="design css"
				value={tagsText}
			/>
			<Form.Row>
				<Form.Checkbox
					label="Favourite"
					name="favourite"
					value={favourite}
					onChange={edited(setFavourite)}
				/>
				<Form.Checkbox
					label="For later"
					name="forlater"
					value={forLater}
					onChange={edited(setForLater)}
				/>
			</Form.Row>
			<Form.Submit text="Add new link" textLoading="Adding..." />
		</Form>
	);
}
