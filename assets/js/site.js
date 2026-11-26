(() => {
    const dataScript = document.querySelector("script[data-site-url]");
    if (!dataScript) {
        return;
    }

    function isNonEmptyString(value) {
        return typeof value === "string" && value.trim().length > 0;
    }

    function assertValidHttpUrl(urlString, label) {
        const parsed = new URL(urlString);
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
            throw new Error(`Link "${label}" in site.json must use HTTP or HTTPS.`);
        }
    }

    function validateSiteData(data) {
        if (!data || typeof data !== "object" || Array.isArray(data)) {
            throw new Error("Site data must be a JSON object.");
        }

        if (
            !isNonEmptyString(data.name) ||
            !isNonEmptyString(data.initials) ||
            !isNonEmptyString(data.role)
        ) {
            throw new Error("site.json is missing required top-level fields (name, initials, role, description).");
        }

        if (!data.navigation || !isNonEmptyString(data.navigation.home) || !isNonEmptyString(data.navigation.projects)) {
            throw new Error("site.json is missing valid navigation labels.");
        }

        if (!data.hero || !isNonEmptyString(data.hero.headline)) {
            throw new Error("site.json is missing hero.headline.");
        }

        if (
            !data.profile ||
            !isNonEmptyString(data.profile.heading) ||
            !isNonEmptyString(data.profile.headline) ||
            !isNonEmptyString(data.profile.description) ||
            !Array.isArray(data.profile.facts)
        ) {
            throw new Error("site.json has invalid profile fields.");
        }

        for (const fact of data.profile.facts) {
            if (!fact || !isNonEmptyString(fact.label) || !isNonEmptyString(fact.value)) {
                throw new Error("Each entry in profile.facts must have label and value.");
            }
        }

        if (
            !data.contact ||
            !isNonEmptyString(data.contact.heading) ||
            !isNonEmptyString(data.contact.headline) ||
            !isNonEmptyString(data.contact.description)
        ) {
            throw new Error("site.json has invalid contact fields.");
        }

        if (!Array.isArray(data.links)) {
            throw new Error("site.json links must be an array.");
        }

        for (const link of data.links) {
            if (!link || !isNonEmptyString(link.label) || !isNonEmptyString(link.url)) {
                throw new Error("Each entry in links must have label and url.");
            }
            assertValidHttpUrl(link.url, link.label);
        }

        return data;
    }

    function setText(selector, value) {
        const node = document.querySelector(selector);
        if (node && typeof value === "string") {
            node.textContent = value;
        }
    }

    function setMultilineText(selector, value) {
        const node = document.querySelector(selector);
        if (!node || typeof value !== "string") {
            return;
        }

        const lines = value.split(/\r?\n/);
        const fragment = document.createDocumentFragment();
        lines.forEach((line, index) => {
            if (index > 0) {
                fragment.append(document.createElement("br"));
            }
            fragment.append(document.createTextNode(line));
        });
        node.replaceChildren(fragment);
    }

    function applyMeta(site) {
        const page = dataScript.dataset.sitePage || "home";
        const metaDescription = document.querySelector('meta[name="description"]');

        if (page === "home") {
            document.title = `${site.name} — ${site.role}`;
            if (metaDescription) {
                metaDescription.content = `${site.name} — ${site.description}`;
            }
        } else if (page === "projects") {
            const projectsPage = site.pages && site.pages.projects;
            const title = (projectsPage && projectsPage.title) || site.navigation.projects;
            document.title = `${title} — ${site.name}`;
            if (metaDescription && projectsPage && projectsPage.metaDescription) {
                metaDescription.content = projectsPage.metaDescription;
            }
        } else if (page === "detail") {
            const detailPage = site.pages && site.pages.detail;
            if (!document.title || document.title.startsWith("Project —")) {
                const title = (detailPage && detailPage.title) || "Project";
                document.title = `${title} — ${site.name}`;
            }
            if (metaDescription && detailPage && detailPage.metaDescription && !new URLSearchParams(window.location.search).get("id")) {
                metaDescription.content = detailPage.metaDescription;
            }
        }
    }

    function applySharedChrome(site) {
        const wordmark = document.querySelector("[data-site-wordmark]");
        if (wordmark) {
            wordmark.setAttribute("aria-label", `${site.name} — ${site.navigation.home}`);
        }
        setText("[data-site-initials]", site.initials);
        setText("[data-site-name]", site.name);
        setText("[data-site-nav-home]", site.navigation.home);
        setText("[data-site-nav-projects]", site.navigation.projects);
        setText("[data-site-footer]", `${site.name} · ${site.role}`);
    }

    function applyHomeContent(site) {
        setMultilineText("[data-site-hero-headline]", site.hero.headline);
        setText("[data-site-description]", site.description);

        setText("[data-site-profile-heading]", site.profile.heading);
        setText("[data-site-profile-headline]", site.profile.headline);
        setText("[data-site-profile-description]", site.profile.description);

        const factsList = document.querySelector("[data-site-profile-facts]");
        if (factsList) {
            const items = site.profile.facts.map((fact) => {
                const row = document.createElement("div");
                const dt = document.createElement("dt");
                dt.textContent = fact.label;
                const dd = document.createElement("dd");
                dd.textContent = fact.value;
                row.append(dt, dd);
                return row;
            });
            factsList.replaceChildren(...items);
        }

        setText("[data-site-contact-heading]", site.contact.heading);
        setText("[data-site-contact-headline]", site.contact.headline);
        setText("[data-site-contact-description]", site.contact.description);


        const linksContainer = document.querySelector("[data-site-links]");
        if (linksContainer) {
            const nodes = site.links.map((link) => {
                const anchor = document.createElement("a");
                anchor.className = "btn btn--well";
                anchor.href = link.url;
                anchor.target = "_blank";
                anchor.rel = "noopener noreferrer";
                anchor.textContent = link.label;
                return anchor;
            });
            linksContainer.replaceChildren(...nodes);
        }
    }

    function applySubpageContent(site) {
        const projectsPage = site.pages && site.pages.projects;
        if (projectsPage) {
            setText("[data-site-projects-title]", projectsPage.title);
            setText("[data-site-projects-description]", projectsPage.description);
        }

        const detailPage = site.pages && site.pages.detail;
        if (detailPage) {
            setText("[data-site-detail-back]", detailPage.backLabel);
        }
    }

    async function loadSiteData() {
        const dataUrl = new URL(dataScript.dataset.siteUrl, document.baseURI);
        const response = await fetch(dataUrl);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status} while loading site.json.`);
        }
        const data = await response.json();
        return validateSiteData(data);
    }

    const sitePromise = loadSiteData().then((site) => {
        applyMeta(site);
        applySharedChrome(site);
        applyHomeContent(site);
        applySubpageContent(site);
        return site;
    });

    window.__siteDataPromise = sitePromise;

    sitePromise.catch((error) => {
        console.error(error);
    });
})();
