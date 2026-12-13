import { defineConfig } from "wxt";

export default defineConfig({
	modules: ["@wxt-dev/module-react"],
	manifestVersion: 3,
	manifest: {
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
	},
});
