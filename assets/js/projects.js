(() => {
    const dataScript = document.querySelector("script[data-projects-url]");
    const projectGrid = document.querySelector("[data-project-grid]");
    const projectDetail = document.querySelector("[data-project-detail]");

    if (!dataScript || (!projectGrid && !projectDetail)) {
        return;
    }

    function element(tagName, className, text) {
        const node = document.createElement(tagName);
        if (className) {
            node.className = className;
        }
        if (text) {
            node.textContent = text;
        }
        return node;
    }

    function appendFormattedText(parent, text) {
        const boldPattern = /\*\*([^*]+)\*\*/g;
        let lastIndex = 0;
        let match;

        while ((match = boldPattern.exec(text)) !== null) {
            if (match.index > lastIndex) {
                parent.append(document.createTextNode(text.slice(lastIndex, match.index)));
            }
            parent.append(element("strong", "", match[1]));
            lastIndex = boldPattern.lastIndex;
        }

        if (lastIndex < text.length) {
            parent.append(document.createTextNode(text.slice(lastIndex)));
        }
    }

    function renderDescription(text) {
        const fragment = document.createDocumentFragment();
        const lines = text.split(/\r?\n/);
        let paragraphLines = [];
        let currentList = null;

        function flushParagraph() {
            if (paragraphLines.length === 0) {
                return;
            }
            const paragraph = document.createElement("p");
            appendFormattedText(paragraph, paragraphLines.join(" "));
            fragment.append(paragraph);
            paragraphLines = [];
        }

        function flushList() {
            if (!currentList) {
                return;
            }
            fragment.append(currentList);
            currentList = null;
        }

        for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line) {
                flushParagraph();
                flushList();
                continue;
            }

            if (/^(?:•|-|\*)\s+/.test(line)) {
                flushParagraph();
                if (!currentList) {
                    currentList = element("ul", "project-description-list");
                }
                const listItem = document.createElement("li");
                appendFormattedText(listItem, line.replace(/^(?:•|-|\*)\s+/, ""));
                currentList.append(listItem);
                continue;
            }

            flushList();
            paragraphLines.push(line);
        }

        flushParagraph();
        flushList();
        return fragment;
    }

    function validateProjects(data) {
        if (!Array.isArray(data)) {
            throw new Error("Project data must be a JSON array.");
        }

        const ids = new Set();
        for (const project of data) {
            if (
                !project ||
                typeof project.id !== "string" ||
                !/^[a-z0-9-]+$/.test(project.id) ||
                ids.has(project.id) ||
                typeof project.title !== "string" ||
                typeof project.type !== "string" ||
                !Array.isArray(project.platforms) ||
                !project.platforms.every((item) => typeof item === "string") ||
                typeof project.cardSummary !== "string" ||
                typeof project.description !== "string" ||
                !Array.isArray(project.images) ||
                !Array.isArray(project.technologies) ||
                !project.technologies.every((item) => typeof item === "string") ||
                !Array.isArray(project.links)
            ) {
                throw new Error("A project in projects.json has invalid or missing fields.");
            }

            ids.add(project.id);

            for (const image of project.images) {
                if (
                    !image ||
                    typeof image.src !== "string" ||
                    typeof image.suggestedPath !== "string" ||
                    typeof image.alt !== "string" ||
                    typeof image.caption !== "string"
                ) {
                    throw new Error(`Invalid screenshot entry for "${project.id}".`);
                }
            }

            for (const link of project.links) {
                if (!link || typeof link.label !== "string" || typeof link.url !== "string") {
                    throw new Error(`Invalid project link for "${project.id}".`);
                }

                const url = new URL(link.url);
                if (url.protocol !== "https:" && url.protocol !== "http:") {
                    throw new Error(`Project link for "${project.id}" must use HTTP or HTTPS.`);
                }
            }
        }

        return data;
    }

    async function loadProjects() {
        const dataUrl = new URL(dataScript.dataset.projectsUrl, document.baseURI);
        const response = await fetch(dataUrl);
        if (!response.ok) {
            throw new Error(`Could not load projects.json (HTTP ${response.status}).`);
        }
        return validateProjects(await response.json());
    }

    function showLoadError(container, error) {
        console.error("Could not load project content.", error);
        const message = element(
            "p",
            "content-error",
            "Could not load project content. Check assets/data/projects.json and open the website via a local web server, for example with \"python -m http.server\"."
        );
        message.setAttribute("role", "alert");
        container.replaceChildren(message);
    }

    function renderProjectCards(projects) {
        const cards = document.createDocumentFragment();

        for (const project of projects) {
            const card = element("a", "project-card");
            card.href = `detail.html?id=${encodeURIComponent(project.id)}`;

            const topline = element("div", "project-card-topline");
            const platforms = element("div", "project-platforms");
            for (const platform of project.platforms) {
                platforms.append(element("span", "tech-chip tech-chip--compact", platform));
            }
            topline.append(platforms);

            const title = element("h2", "", project.title);
            const summary = element("p", "project-card-summary", project.cardSummary);
            const footer = element("div", "project-card-footer");
            footer.append(element("span", "project-card-action", "View details"));

            card.append(topline, title, summary, footer);
            cards.append(card);
        }

        projectGrid.replaceChildren(cards);
    }

    function createScreenshotFigure(imageData) {
        const figure = element("figure", "screenshot-slot");
        const image = element("img", "");
        image.alt = imageData.alt;

        const placeholder = element("div", "screenshot-placeholder");
        placeholder.setAttribute("role", "img");
        placeholder.setAttribute("aria-label", `Screenshot placeholder: ${imageData.alt}`);
        const placeholderLabel = element("span", "", "No screenshot");
        placeholder.append(placeholderLabel);

        if (imageData.src) {
            image.hidden = true;
            image.addEventListener("load", () => {
                image.hidden = false;
                placeholder.hidden = true;
            }, { once: true });
            image.addEventListener("error", () => {
                image.hidden = true;
                placeholderLabel.textContent = "Screenshot failed to load";
            }, { once: true });
            image.src = imageData.src;
        } else {
            image.hidden = true;
        }

        figure.append(image, placeholder, element("figcaption", "", imageData.caption));
        return figure;
    }

    function renderGallery(images) {
        if (images.length === 0) {
            return null;
        }

        const section = element("section", "project-gallery");
        section.setAttribute("aria-labelledby", "gallery-title");
        const heading = element("div", "project-gallery-heading");
        const title = element("h2", "", "Screenshots");
        title.id = "gallery-title";
        heading.append(title);

        if (images.length === 1) {
            const grid = element("div", "gallery-grid");
            grid.append(createScreenshotFigure(images[0]));
            section.append(heading, grid);
            return section;
        }

        const carousel = element("div", "gallery-carousel");
        carousel.setAttribute("role", "region");
        carousel.setAttribute("aria-roledescription", "carousel");
        carousel.setAttribute("aria-label", "Project screenshots");
        carousel.tabIndex = 0;

        const controls = element("div", "carousel-controls");
        const prevButton = element("button", "btn carousel-btn");
        prevButton.type = "button";
        prevButton.setAttribute("aria-label", "Previous image");
        const prevIcon = element("span", "btn-icon", "←");
        prevIcon.setAttribute("aria-hidden", "true");
        prevButton.append(prevIcon);

        const counter = element("span", "carousel-counter", `1 / ${images.length}`);
        counter.setAttribute("aria-live", "polite");

        const nextButton = element("button", "btn carousel-btn");
        nextButton.type = "button";
        nextButton.setAttribute("aria-label", "Next image");
        const nextIcon = element("span", "btn-icon", "→");
        nextIcon.setAttribute("aria-hidden", "true");
        nextButton.append(nextIcon);

        controls.append(prevButton, counter, nextButton);
        heading.append(controls);

        const viewport = element("div", "carousel-viewport");
        const track = element("div", "carousel-track");
        const dots = element("div", "carousel-dots");
        const dotButtons = [];

        images.forEach((imageData, index) => {
            const slide = element("div", "carousel-slide");
            slide.append(createScreenshotFigure(imageData));
            track.append(slide);

            const dot = element("button", "carousel-dot");
            dot.type = "button";
            dot.setAttribute("aria-label", `Image ${index + 1} of ${images.length}`);
            dot.addEventListener("click", () => goToSlide(index));
            dots.append(dot);
            dotButtons.push(dot);
        });

        let activeIndex = 0;
        function goToSlide(nextIndex) {
            activeIndex = (nextIndex + images.length) % images.length;
            track.style.transform = `translateX(-${activeIndex * 100}%)`;
            counter.textContent = `${activeIndex + 1} / ${images.length}`;
            dotButtons.forEach((dot, index) => {
                const isActive = index === activeIndex;
                dot.classList.toggle("is-active", isActive);
                if (isActive) {
                    dot.setAttribute("aria-current", "true");
                } else {
                    dot.removeAttribute("aria-current");
                }
            });
        }

        prevButton.addEventListener("click", () => goToSlide(activeIndex - 1));
        nextButton.addEventListener("click", () => goToSlide(activeIndex + 1));
        carousel.addEventListener("keydown", (event) => {
            if (event.key === "ArrowLeft") {
                event.preventDefault();
                goToSlide(activeIndex - 1);
            } else if (event.key === "ArrowRight") {
                event.preventDefault();
                goToSlide(activeIndex + 1);
            }
        });

        goToSlide(0);
        viewport.append(track);
        carousel.append(viewport, dots);
        section.append(heading, carousel);
        return section;
    }

    function renderChipSection(title, headingId, items) {
        const section = element("section", "detail-section");
        const heading = element("h2", "", title);
        heading.id = headingId;
        section.setAttribute("aria-labelledby", headingId);
        const list = element("ul", "tech-stack");
        for (const item of items) {
            list.append(element("li", "tech-chip", item));
        }
        section.append(heading, list);
        return section;
    }

    function renderProjectDetail(projects) {
        const projectId = new URLSearchParams(window.location.search).get("id");
        const project = projects.find((item) => item.id === projectId);

        if (!project) {
            const message = element("p", "content-error", "This project could not be found.");
            message.setAttribute("role", "alert");
            const link = element("a", "", "Back to projects");
            link.href = "../projects.html";
            message.append(" ", link);
            projectDetail.replaceChildren(message);
            return;
        }

        const fallbackSiteName = document.querySelector("[data-site-name]")?.textContent?.trim() || "Portfolio";
        document.title = `${project.title} — ${fallbackSiteName}`;
        if (window.__siteDataPromise) {
            window.__siteDataPromise
                .then((site) => {
                    if (site && site.name) {
                        document.title = `${project.title} — ${site.name}`;
                    }
                })
                .catch(() => { });
        }
        const metaDescription = document.querySelector('meta[name="description"]');
        if (metaDescription) {
            metaDescription.content = project.cardSummary;
        }

        const detail = document.createDocumentFragment();
        const intro = element("header", "detail-intro");
        intro.append(
            element("h1", "", project.title),
            element("p", "detail-lead", project.cardSummary)
        );

        const description = element("section", "detail-section project-description");
        description.setAttribute("aria-labelledby", "description-title");
        const descriptionHeading = element("h2", "", "Project Description");
        descriptionHeading.id = "description-title";
        description.append(descriptionHeading, renderDescription(project.description));

        const content = element("div", "detail-content");
        const supporting = element("aside", "detail-sidebar");
        if (project.platforms.length > 0) {
            supporting.append(renderChipSection("Platforms", "platforms-title", project.platforms));
        }
        if (project.technologies.length > 0) {
            supporting.append(renderChipSection("Technologies", "technologies-title", project.technologies));
        }

        if (project.links.length > 0) {
            const linksSection = element("section", "detail-section");
            linksSection.append(element("h2", "", "Project Links"));
            const links = element("div", "external-links");
            for (const projectLink of project.links) {
                const link = element("a", "", projectLink.label);
                link.href = projectLink.url;
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                links.append(link);
            }
            linksSection.append(links);
            supporting.append(linksSection);
        }

        detail.append(intro);
        const gallery = renderGallery(project.images);
        if (gallery) {
            detail.append(gallery);
        }
        content.append(description);
        if (supporting.childElementCount > 0) {
            content.append(supporting);
        }
        detail.append(content);

        projectDetail.replaceChildren(detail);
    }

    const target = projectGrid || projectDetail;
    loadProjects()
        .then((projects) => {
            if (projectGrid) {
                renderProjectCards(projects);
            }
            if (projectDetail) {
                renderProjectDetail(projects);
            }
        })
        .catch((error) => showLoadError(target, error));
})();
