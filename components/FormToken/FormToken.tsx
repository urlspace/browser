import { useState } from "react";

import { errorMessage, verifyToken } from "@/utils/api.ts";
import { tokenItem } from "@/utils/storage.ts";

import Form, { type SubmitHelpers } from "../Form/Form.tsx";

export default function FormToken({ onSaved }: { onSaved: () => void }) {
	const [token, setToken] = useState("");

	async function handleSubmit({ setError }: SubmitHelpers) {
		const value = token.trim();
		try {
			await verifyToken(value);
			await tokenItem.setValue(value);
			setToken("");
			onSaved();
		} catch (error) {
			setError(errorMessage(error));
		}
	}

	return (
		<Form onSubmit={handleSubmit}>
			<Form.Input
				label="API token"
				name="token"
				type="password"
				autoComplete="off"
				ignorePasswordManagers
				required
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
	);
}
