<script lang="ts">
	import XIcon from "phosphor-svelte/lib/XIcon";

	import { Button } from "#lib/components/ui/button/index.ts";
	import { t } from "#lib/i18n/index.ts";

	let { onclick }: { onclick: () => void } = $props();
</script>

<Button
	data-close-button
	variant="secondary"
	size="icon-sm"
	aria-label={t("shell.toaster.a11y.close")}
	class="absolute inset-y-0 end-3 my-auto size-8 transition-none"
	{onclick}
>
	<XIcon />
</Button>
