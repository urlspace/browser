import { useEffect, useState } from "react";

import Form, { type SubmitHelpers } from "@/components/Form/Form.tsx";
import Heading from "@/components/Heading/Heading.tsx";
import Stack from "@/components/Stack/Stack.tsx";
import { errorMessage, verifyToken } from "@/utils/api.ts";
import {
	favouriteByDefaultItem,
	forLaterByDefaultItem,
	tokenItem,
} from "@/utils/storage.ts";

export default function App() {
	const [isLoading, setIsLoading] = useState(true);
	const [token, setToken] = useState("");
	const [favouriteByDefault, setFavouriteByDefault] = useState(false);
	const [forLaterByDefault, setForLaterByDefault] = useState(false);
	const [preferencesStatus, setPreferencesStatus] = useState("");

	useEffect(() => {
		void Promise.all([
			tokenItem.getValue(),
			favouriteByDefaultItem.getValue(),
			forLaterByDefaultItem.getValue(),
		]).then(([token, favourite, forLater]) => {
			setToken(token);
			setFavouriteByDefault(favourite);
			setForLaterByDefault(forLater);
			setIsLoading(false);
		});
	}, []);

	async function saveToken({ setError }: SubmitHelpers) {
		const value = token.trim();
		if (!value) {
			await tokenItem.removeValue();
			return;
		}
		try {
			await verifyToken(value);
			await tokenItem.setValue(value);
		} catch (error) {
			setError(errorMessage(error));
		}
	}

	async function savePreferences() {
		await Promise.all([
			favouriteByDefaultItem.setValue(favouriteByDefault),
			forLaterByDefaultItem.setValue(forLaterByDefault),
		]);
		setPreferencesStatus("Preferences saved.");
	}

	if (isLoading) {
		return null;
	}

	return (
		<Stack gap={2}>
			<Heading level={1} text="Settings" bg="bg" />

			<Stack>
				<Heading level={2} text="API token" bg="bg" />
				<Form onSubmit={saveToken}>
					<Form.Input
						label="API token"
						name="token"
						type="password"
						autoComplete="off"
						ignorePasswordManagers
						value={token}
						onChange={setToken}
						description={
							<>
								Create a token at{" "}
								<a href="https://my.url.space/settings" target="_blank">
									my.url.space/settings
								</a>
								.
							</>
						}
					/>
					<Form.Submit text="Save token" textLoading="Saving..." />
				</Form>
			</Stack>

			<Stack>
				<Heading level={2} text="New links" bg="bg" />
				{preferencesStatus ? <p role="status">{preferencesStatus}</p> : null}
				<Form onSubmit={savePreferences}>
					<Form.Checkbox
						label="Mark new links as favourite by default"
						name="favourite-by-default"
						value={favouriteByDefault}
						onChange={(value) => {
							setFavouriteByDefault(value);
							setPreferencesStatus("");
						}}
					/>
					<Form.Checkbox
						label="Mark new links as for later by default"
						name="for-later-by-default"
						value={forLaterByDefault}
						onChange={(value) => {
							setForLaterByDefault(value);
							setPreferencesStatus("");
						}}
					/>
					<Form.Submit text="Save preferences" textLoading="Saving..." />
				</Form>
			</Stack>
		</Stack>
	);
}
