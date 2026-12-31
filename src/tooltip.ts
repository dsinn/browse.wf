/**
Creates a Bootstrap tooltip instance for an element.
Returns the instance so callers can use a plain call instead of `new` for its side effects.
*/
export function createTooltip(elm: Element, options?: Record<string, unknown>): unknown {
	return new window.bootstrap.Tooltip(elm, options);
}

/**
Attaches a Bootstrap tooltip to an element.
*/
export function addTooltip(elm: HTMLElement, title: string): void {
	elm.dataset.bsToggle = 'tooltip';
	elm.dataset.bsTitle = title;
	createTooltip(elm);
}

/**
Disposes the Bootstrap tooltips of the elements inside a container that have them (see addTooltip), for use before the
container's content is replaced. A tooltip that is showing is removed with its element, rather than staying on screen
with nothing to dismiss it, and the instances don't pile up in Bootstrap's registry.
*/
export function disposeTooltips(container: Element): void {
	for (const elm of container.querySelectorAll('[data-bs-toggle="tooltip"]')) {
		window.bootstrap.Tooltip.getInstance(elm)?.dispose();
	}
}

window.addTooltip = addTooltip;
