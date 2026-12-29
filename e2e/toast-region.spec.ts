import { expect, type Locator, type Page, test } from "@playwright/test";

import { DEV_SERVER_URL } from "../playwright.config";
import russianShell from "../src/lib/i18n/locales/ru/shell.json" with { type: "json" };
import {
	emitMessageSent,
	FIRST_ROUTE_COMPILE_MS,
	installEventInjection,
	installTauriShim,
} from "./support/app";
import { APP_SETTINGS } from "./support/page-stack";
import { restingToast, showRestingToast } from "./support/toast";

test.use({ baseURL: DEV_SERVER_URL });

const MESSAGE_TOASTS_MODULE_URL =
	"/src/lib/components/incoming-message-toast/incoming-message-toast-manager.ts";
const LANGUAGE_PAGE = `${APP_SETTINGS}/language`;
const HOTKEY = "Alt+T";
const TOAST_LABEL = "Region probe";
const TOAST_GONE_MS = 15_000;
const CLOSING_MS = 2000;

test.describe.configure({ timeout: 180_000 });

const russian = (page: Page) =>
	page.getByRole("option", { name: "Russian Русский", exact: true });

async function openLanguagePage(page: Page): Promise<void> {
	await installTauriShim(page, { platform: "macos" });
	await installEventInjection(page);
	await page.goto(LANGUAGE_PAGE);
	await russian(page).waitFor({ timeout: FIRST_ROUTE_COMPILE_MS });
	await page.mouse.move(0, 0);
}

async function expectRegionThroughAToast(
	page: Page,
	{ name }: { name: string },
): Promise<void> {
	const region = page.getByRole("region", { name, exact: true });
	await expect(region).toHaveAttribute("aria-keyshortcuts", HOTKEY);
	const toast = await showRestingToast({
		page,
		edge: "bottom",
		label: TOAST_LABEL,
	});
	await expect(region).toHaveAttribute("aria-keyshortcuts", HOTKEY);
	await expect(toast).toHaveCount(0, { timeout: TOAST_GONE_MS });
	await expect(region).toHaveAttribute("aria-keyshortcuts", HOTKEY);
}

test("names the toast region in the UI language with its hotkey kept apart", async ({
	page,
}) => {
	await openLanguagePage(page);
	await expectRegionThroughAToast(page, { name: "Notifications" });

	await russian(page).click();
	await expect(page.locator("html")).toHaveAttribute("lang", "ru");
	await page.mouse.move(0, 0);
	await expectRegionThroughAToast(page, {
		name: russianShell.toaster.a11y.region,
	});
});

test("focuses the toaster on its hotkey", async ({ page }) => {
	await openLanguagePage(page);
	await showRestingToast({ page, edge: "bottom", label: TOAST_LABEL });

	await page.keyboard.press("Alt+KeyT");

	await expect(page.locator("[data-sonner-toaster]")).toBeFocused();
});

const closeButton = (toast: Locator) =>
	toast.getByRole("button", { name: "Close notification" });

for (const edge of ["bottom", "top"] as const) {
	test(`a cursor closes a toast at the ${edge} with its close button`, async ({
		page,
	}) => {
		await openLanguagePage(page);
		const toast = await showRestingToast({
			page,
			edge,
			label: TOAST_LABEL,
		});

		await expect(closeButton(toast)).toHaveCSS("clip-path", "none");
		await closeButton(toast).click();

		await expect(toast).toHaveCount(0, { timeout: CLOSING_MS });
	});

	test(`a finger closes a toast at the ${edge} with the close button a cursor brought up`, async ({
		page,
	}) => {
		await openLanguagePage(page);
		const toast = await showRestingToast({
			page,
			edge,
			label: TOAST_LABEL,
		});

		await closeButton(toast).tap();

		await expect(toast).toHaveCount(0, { timeout: CLOSING_MS });
	});

	test(`a touch screen hides the close button of a toast at the ${edge} from sight and taps but not from screen readers`, async ({
		page,
	}) => {
		await openLanguagePage(page);
		await page.touchscreen.tap(1, 1);
		const toast = await showRestingToast({
			page,
			edge,
			label: TOAST_LABEL,
		});
		const close = closeButton(toast);

		await expect(close).toHaveCSS("clip-path", "inset(50%)");
		const takesTaps = await close.evaluate((button) => {
			const { left, top, width, height } = button.getBoundingClientRect();
			return button.contains(
				document.elementFromPoint(left + width / 2, top + height / 2),
			);
		});
		expect(takesTaps).toBe(false);

		await close.evaluate((button: HTMLElement) => button.click());

		await expect(toast).toHaveCount(0, { timeout: CLOSING_MS });
	});
}

test("a cursor closes a message toast without opening its chat", async ({
	page,
}) => {
	await openLanguagePage(page);
	await emitMessageSent(page, {
		type: "Text",
		body: { text: TOAST_LABEL },
		messageId: "closed",
		conversationId: "100009:123456000",
		senderId: 100009,
		timestamp: Date.now() + 60_000,
		unsent: false,
		reactions: [],
		replyToMessage: null,
	});
	const toast = await restingToast({ page, label: TOAST_LABEL });

	await closeButton(toast).click();

	await expect(toast).toHaveCount(0, { timeout: CLOSING_MS });
	await expect(
		page.waitForURL("**/chat/**", { timeout: CLOSING_MS }),
	).rejects.toThrow();
});

test("a cursor closes the oldest of four stacked message toasts", async ({
	page,
}) => {
	await openLanguagePage(page);
	const labels = ["Oldest", "Second", "Third", "Newest"];
	for (const text of labels)
		await page.evaluate(
			async ({ module, text }) => {
				const { showIncomingMessageToast } = await import(module);
				showIncomingMessageToast({
					conversationId: text,
					message: { type: "Text", body: { text } },
				});
			},
			{ module: MESSAGE_TOASTS_MODULE_URL, text },
		);
	const toasts = page.locator("[data-sonner-toast]");
	const oldest = toasts.filter({ hasText: "Oldest" });
	await expect(toasts).toHaveCount(labels.length);

	await closeButton(oldest).click({ timeout: CLOSING_MS });

	await expect(oldest).toHaveCount(0, { timeout: CLOSING_MS });
});
