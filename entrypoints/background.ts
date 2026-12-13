export default defineBackground(() => {
	browser.runtime.onInstalled.addListener((details) => {
		if (details.reason === "install") {
			void browser.runtime.openOptionsPage();
		}

		browser.contextMenus.create({
			id: "add-link",
			title: "Add link",
			contexts: ["action"],
		});
		browser.contextMenus.create({
			id: "save-all-tabs",
			title: "Save all tabs",
			contexts: ["action"],
		});
		browser.contextMenus.create({
			id: "go-to-dashboard",
			title: "Go to dashboard",
			contexts: ["action"],
		});
		browser.contextMenus.create({
			id: "go-to-settings",
			title: "Go to settings",
			contexts: ["action"],
		});
	});

	browser.contextMenus.onClicked.addListener((info) => {
		switch (info.menuItemId) {
			case "add-link":
				void browser.action.openPopup();
				break;
			case "save-all-tabs":
				void browser.tabs.create({
					url: browser.runtime.getURL("/save-tabs.html"),
				});
				break;
			case "go-to-dashboard":
				void browser.tabs.create({ url: "https://my.url.space" });
				break;
			case "go-to-settings":
				void browser.runtime.openOptionsPage();
				break;
		}
	});
});
