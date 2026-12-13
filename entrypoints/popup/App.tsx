import { useEffect, useState } from "react";

import FormToken from "@/components/FormToken/FormToken.tsx";
import Stack from "@/components/Stack/Stack.tsx";
import { tokenItem } from "@/utils/storage.ts";

import FormLink from "./FormLink.tsx";

import styles from "./App.module.css";

type View = "loading" | "token" | "link";

export default function App() {
	const [view, setView] = useState<View>("loading");
	const [notice, setNotice] = useState("");

	useEffect(() => {
		void tokenItem.getValue().then((token) => {
			setView(token ? "link" : "token");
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
