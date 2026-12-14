import { defineConfig } from "wxt";

export default defineConfig({
	modules: ["@wxt-dev/module-react"],
	manifestVersion: 3,
	manifest: ({ browser }) => ({
		name: "url.space",
		description: "Save the current page or all open tabs to url.space.",
		permissions: ["activeTab", "contextMenus", "scripting", "storage"],
		optional_permissions: ["tabs"],
		host_permissions: ["https://api.url.space/*"],
		commands: {
			_execute_action: {
				suggested_key: { default: "Alt+Shift+U" },
			},
		},
		...(browser === "firefox" && {
			browser_specific_settings: {
				gecko: {
					id: "browser@url.space",
					strict_min_version: "140.0",
					data_collection_permissions: {
						required: ["authenticationInfo", "browsingActivity", "websiteContent"],
					},
				},
			},
		}),
	}),
});
