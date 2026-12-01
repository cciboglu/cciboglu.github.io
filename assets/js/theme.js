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

    function mountStatusbar() {
        const bar = document.createElement("div");
        bar.className = "statusbar";
        bar.setAttribute("aria-hidden", "true");
        bar.innerHTML = `
            <span class="statusbar-icons">
                <svg viewBox="0 0 24 14"><rect x="0.75" y="1.75" width="19" height="10.5" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="21" y="5" width="2" height="4" rx="1"/><rect x="3" y="4" width="12" height="6" rx="1"/></svg>
                <svg viewBox="0 0 18 14"><rect x="0" y="10" width="3" height="4"/><rect x="5" y="7" width="3" height="7"/><rect x="10" y="4" width="3" height="10"/><rect x="15" y="0" width="3" height="14"/></svg>
            </span>
            <time class="statusbar-clock"></time>`;
        document.body.prepend(bar);

        const clock = bar.querySelector("time");
        const tick = () => {
            clock.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        };
        tick();
        setInterval(tick, 15000);
    }

    window.addEventListener("storage", syncStoredTheme);
    window.addEventListener("pageshow", syncStoredTheme);

    document.addEventListener("DOMContentLoaded", () => {
        // The stylesheet and the button are guaranteed to be available now.
        applyTheme();
        mountStatusbar();

        document.querySelector("[data-theme-toggle]")?.addEventListener("click", () => {
            chosenTheme = root.dataset.theme === "light" ? "dark" : "light";
            storeTheme(chosenTheme);
            applyTheme();
        });
    });
})();
