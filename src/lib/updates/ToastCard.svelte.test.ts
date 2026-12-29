// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/svelte";
import InfoIcon from "phosphor-svelte/lib/InfoIcon";
import { afterEach, describe, expect, it, vi } from "vitest";

import ToastCard from "./ToastCard.svelte";

const closeButton = () =>
	screen.queryByRole("button", { name: "Close notification" });

afterEach(cleanup);

describe("the close button of an update card", () => {
	it("closes a card that times out without activating it", () => {
		const closeToast = vi.fn();
		const onActivate = vi.fn();
		render(ToastCard, {
			props: { icon: InfoIcon, title: "Updated", onActivate, closeToast },
		});

		closeButton()?.click();

		expect(closeToast).toHaveBeenCalledOnce();
		expect(onActivate).not.toHaveBeenCalled();
	});

	it("is left out when nothing can close the card", () => {
		render(ToastCard, { props: { icon: InfoIcon, title: "Installing" } });

		expect(closeButton()).toBeNull();
	});
});
