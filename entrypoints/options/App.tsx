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
	const [savedToken, setSavedToken] = useState("");
	const [favouriteByDefault, setFavouriteByDefault] = useState(false);
	const [forLaterByDefault, setForLaterByDefault] = useState(false);

	useEffect(() => {
		void Promise.all([
			tokenItem.getValue(),
			favouriteByDefaultItem.getValue(),
			forLaterByDefaultItem.getValue(),
		]).then(([token, favourite, forLater]) => {
			setToken(token);
			setSavedToken(token);
			setFavouriteByDefault(favourite);
			setForLaterByDefault(forLater);
			setIsLoading(false);
		});
	}, []);

	async function saveToken({ setError }: SubmitHelpers) {
		const value = token.trim();
		if (!value) {
			await tokenItem.removeValue();
			setSavedToken("");
			return;
		}
		try {
			await verifyToken(value);
			await tokenItem.setValue(value);
			setSavedToken(value);
		} catch (error) {
			setError(errorMessage(error));
		}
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
					<Form.Submit
						disabled={token.trim() === savedToken}
						text="Save token"
						textLoading="Saving..."
					/>
				</Form>
			</Stack>

			<Stack>
				<Heading level={2} text="New links" bg="bg" />
				<Form onSubmit={() => {}}>
					<Form.Checkbox
						label="Mark new links as favourite by default"
						name="favourite-by-default"
						value={favouriteByDefault}
						onChange={(value) => {
							setFavouriteByDefault(value);
							void favouriteByDefaultItem.setValue(value);
						}}
					/>
					<Form.Checkbox
						label="Mark new links as for later by default"
						name="for-later-by-default"
						value={forLaterByDefault}
						onChange={(value) => {
							setForLaterByDefault(value);
							void forLaterByDefaultItem.setValue(value);
						}}
					/>
				</Form>
			</Stack>
		</Stack>
	);
}
