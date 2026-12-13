import { useEffect, useState } from "react";

import FormToken from "@/components/FormToken/FormToken.tsx";
import Stack from "@/components/Stack/Stack.tsx";
import { tokenItem } from "@/utils/storage.ts";

import FormLink from "./FormLink.tsx";

import styles from "./App.module.css";

type View = "loading" | "error" | "token" | "link";

export default function App() {
	const [view, setView] = useState<View>("loading");
	const [notice, setNotice] = useState("");

	useEffect(() => {
		tokenItem
			.getValue()
			.then((token) => {
				setView(token ? "link" : "token");
			})
			.catch(() => {
				setView("error");
			});
	}, []);

	async function handleUnauthorized() {
		await tokenItem.removeValue();
		setNotice("Your API token is invalid or was revoked. Add a new one.");
		setView("token");
	}

	if (view === "loading") {
		return null;
	}

	if (view === "error") {
		return (
			<p role="alert">Something went wrong. Close this popup and try again.</p>
		);
	}

	if (view === "token") {
		return (
			<Stack gap={0.75}>
				<h1 className={styles.title}>url.space</h1>
				{notice ? <p role="alert">{notice}</p> : null}
				<FormToken onSaved={() => setView("link")} />
			</Stack>
		);
	}

	return <FormLink onUnauthorized={handleUnauthorized} />;
}
