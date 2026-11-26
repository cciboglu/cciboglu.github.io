// Loaded synchronously in <head> so the theme is set before the first paint.
(() => {
    const storageKey = "theme";
    const root = document.documentElement;
    const systemLight = window.matchMedia("(prefers-color-scheme: light)");

    // Storage can be unavailable, e.g. when the browser blocks site data.
    function readStoredTheme() {
        try {
            const value = window.localStorage.getItem(storageKey);
            return value === "light" || value === "dark" ? value : null;
        } catch {
            return null;
        }
    }

    function storeTheme(theme) {
        try {
            window.localStorage.setItem(storageKey, theme);
        } catch {
            // The choice then only lasts until the page is left.
        }
    }

    let chosenTheme = readStoredTheme();

    function applyTheme() {
        const theme = chosenTheme || (systemLight.matches ? "light" : "dark");
        root.dataset.theme = theme;

        const themeColor = document.querySelector('meta[name="theme-color"]');
        if (themeColor) {
            themeColor.content = getComputedStyle(root).getPropertyValue("--page").trim() || themeColor.content;
        }

        const toggle = document.querySelector("[data-theme-toggle]");
        if (toggle) {
            const label = theme === "light" ? "Switch to dark mode" : "Switch to light mode";
            toggle.setAttribute("aria-label", label);
            toggle.title = label;
        }
    }

    applyTheme();
    systemLight.addEventListener("change", applyTheme);

    // Keeps other open tabs and pages restored from the back/forward cache in sync.
    function syncStoredTheme() {
        chosenTheme = readStoredTheme() || chosenTheme;
        applyTheme();
    }

    window.addEventListener("storage", syncStoredTheme);
    window.addEventListener("pageshow", syncStoredTheme);

    document.addEventListener("DOMContentLoaded", () => {
        // The stylesheet and the button are guaranteed to be available now.
        applyTheme();

        document.querySelector("[data-theme-toggle]")?.addEventListener("click", () => {
            chosenTheme = root.dataset.theme === "light" ? "dark" : "light";
            storeTheme(chosenTheme);
            applyTheme();
        });
    });
})();
