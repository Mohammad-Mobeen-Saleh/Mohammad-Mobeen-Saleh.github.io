(function () {
    "use strict";

    const root = document.documentElement;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const desktopNav = window.matchMedia("(min-width: 1080px)");

    const motionOK = () => !reduceMotion.matches;
    const fine = () => finePointer.matches;
    const clamp = (v, min, max) => Math.min(max, Math.max(min, v));


    /* ------------------------------------------------------------------
       Menü
       ------------------------------------------------------------------ */

    const header = document.querySelector(".site-header");
    const menuButton = document.querySelector("#menuButton");
    const mainNav = document.querySelector("#mainNav");
    const menuLabel = menuButton ? (menuButton.querySelector(".menu-label") || menuButton) : null;
    const navLinks = mainNav ? Array.from(mainNav.querySelectorAll("a")) : [];

    navLinks.forEach(function (link, index) {
        link.style.setProperty("--ni", index);
    });

    function setMenu(open) {
        if (!menuButton || !mainNav) return;

        mainNav.classList.toggle("is-open", open);
        menuButton.setAttribute("aria-expanded", String(open));
        menuLabel.textContent = open ? "Schliessen" : "Menü";
        root.classList.toggle("menu-open", open && !desktopNav.matches);

        if (open && header) header.classList.remove("is-hidden");
    }

    function menuIsOpen() {
        return mainNav && mainNav.classList.contains("is-open");
    }

    if (menuButton && mainNav) {

        menuButton.addEventListener("click", function () {
            setMenu(!menuIsOpen());
        });

        mainNav.addEventListener("click", function (event) {
            if (event.target.closest("a")) setMenu(false);
        });

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape") {
                const wasOpen = menuIsOpen();
                setMenu(false);
                if (wasOpen && mainNav.contains(document.activeElement)) menuButton.focus();
            }

            // Fokus bleibt in der geöffneten Vollbild-Navigation
            if (event.key === "Tab" && menuIsOpen() && !desktopNav.matches) {
                const items = [menuButton].concat(navLinks);
                const first = items[0];
                const last = items[items.length - 1];

                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        });

        desktopNav.addEventListener("change", function () {
            setMenu(false);
            placeIndicator();
        });
    }


    /* ------------------------------------------------------------------
       Header: ein- und ausblenden, Farbton, Fortschritt
       ------------------------------------------------------------------ */

    const progressBar = header ? header.querySelector(".scroll-progress") : null;
    const toneZones = Array.from(document.querySelectorAll("[data-tone]"));
    let lastY = window.scrollY;
    let headerFocus = false;

    if (header) {
        header.addEventListener("focusin", function () {
            headerFocus = true;
            header.classList.remove("is-hidden");
        });
        header.addEventListener("focusout", function () {
            headerFocus = false;
        });
    }

    function updateHeader() {
        if (!header) return;

        const y = window.scrollY;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const delta = y - lastY;

        header.classList.toggle("is-scrolled", y > 8);

        if (!menuIsOpen() && !headerFocus) {
            if (y > 160 && delta > 4) header.classList.add("is-hidden");
            else if (delta < -4 || y <= 160) header.classList.remove("is-hidden");
        }

        lastY = y;

        if (progressBar) progressBar.style.setProperty("--progress", max > 0 ? (y / max).toFixed(4) : 0);

        const probe = header.offsetHeight / 2;
        let tone = "light";
        for (const zone of toneZones) {
            const r = zone.getBoundingClientRect();
            if (r.top <= probe && r.bottom >= probe) tone = zone.dataset.tone;
        }
        if (header.dataset.tone !== tone) header.dataset.tone = tone;
    }


    /* ------------------------------------------------------------------
       Aktiver Abschnitt in der Navigation
       ------------------------------------------------------------------ */

    const indicator = mainNav ? mainNav.querySelector(".nav-indicator") : null;
    const spyLinks = navLinks.filter(function (link) {
        const hash = link.getAttribute("href");
        return hash && hash.charAt(0) === "#" && document.getElementById(hash.slice(1));
    });
    let activeLink = null;

    function placeIndicator(target) {
        if (!indicator) return;
        const link = target || activeLink;

        if (!link || !desktopNav.matches) {
            indicator.style.setProperty("--io", 0);
            return;
        }

        indicator.style.setProperty("--ix", link.offsetLeft + 10 + "px");
        indicator.style.setProperty("--iw", Math.max(0, link.offsetWidth - 20) + "px");
        indicator.style.setProperty("--io", 1);
    }

    navLinks.forEach(function (link) {
        link.addEventListener("pointerenter", function () { placeIndicator(link); });
        link.addEventListener("focus", function () { placeIndicator(link); });
        link.addEventListener("blur", function () { placeIndicator(); });
    });

    if (mainNav) mainNav.addEventListener("pointerleave", function () { placeIndicator(); });

    if (spyLinks.length && "IntersectionObserver" in window) {
        const sections = new Map();
        spyLinks.forEach(function (link) {
            sections.set(document.getElementById(link.getAttribute("href").slice(1)), link);
        });

        const spy = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                const link = sections.get(entry.target);
                if (entry.isIntersecting) {
                    spyLinks.forEach(function (l) {
                        l.classList.remove("is-active");
                        l.removeAttribute("aria-current");
                    });
                    link.classList.add("is-active");
                    link.setAttribute("aria-current", "location");
                    activeLink = link;
                    placeIndicator();
                } else if (activeLink === link) {
                    link.classList.remove("is-active");
                    link.removeAttribute("aria-current");
                    activeLink = null;
                    placeIndicator();
                }
            });
        }, { rootMargin: "-45% 0px -50% 0px" });

        sections.forEach(function (_link, section) { spy.observe(section); });
    }


    /* ------------------------------------------------------------------
       Text in Wörter und Buchstaben zerlegen
       ------------------------------------------------------------------ */

    function splitWords(element) {
        let index = 0;
        Array.from(element.childNodes).forEach(function (node) {
            if (node.nodeType !== Node.TEXT_NODE) return;

            const parts = node.textContent.split(/(\s+)/);
            const fragment = document.createDocumentFragment();

            parts.forEach(function (part) {
                if (!part) return;
                if (/^\s+$/.test(part)) {
                    fragment.appendChild(document.createTextNode(" "));
                    return;
                }
                const word = document.createElement("span");
                const inner = document.createElement("span");
                word.className = "word";
                inner.className = "word-inner";
                inner.textContent = part;
                word.style.setProperty("--wi", index++);
                word.appendChild(inner);
                fragment.appendChild(word);
            });

            node.replaceWith(fragment);
        });
        return Array.from(element.querySelectorAll(".word"));
    }

    document.querySelectorAll(".split-title, .scrub-title").forEach(splitWords);

    const kineticChars = [];

    document.querySelectorAll(".kinetic-title").forEach(function (title) {
        const label = document.createElement("span");
        label.className = "sr-only";
        label.textContent = title.textContent.replace(/\s+/g, " ").trim();

        let charIndex = 0;

        title.querySelectorAll(".line").forEach(function (line) {
            const words = line.textContent.trim().split(/\s+/);
            line.textContent = "";
            line.setAttribute("aria-hidden", "true");

            words.forEach(function (word, wordIndex) {
                const wrap = document.createElement("span");
                wrap.className = "kw";

                Array.from(word).forEach(function (letter) {
                    const char = document.createElement("span");
                    char.className = "char";
                    char.textContent = letter;
                    char.style.setProperty("--ci", charIndex++);
                    wrap.appendChild(char);

                    kineticChars.push({
                        el: char,
                        bold: line.classList.contains("line-1"),
                        cx: 0, cy: 0, size: 0,
                        f: 0
                    });
                });

                line.appendChild(wrap);
                if (wordIndex < words.length - 1) line.appendChild(document.createTextNode(" "));
            });
        });

        title.insertBefore(label, title.firstChild);

        const reveal = function () { title.classList.add("is-in"); };
        if (document.fonts && document.fonts.ready) {
            Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 900); })]).then(reveal);
        } else {
            reveal();
        }
    });


    /* ------------------------------------------------------------------
       Einblenden beim Scrollen
       ------------------------------------------------------------------ */

    const revealTargets = document.querySelectorAll("[data-reveal], .split-title");

    document.querySelectorAll(".skill-card").forEach(function (card) {
        card.querySelectorAll("li").forEach(function (li, i) { li.style.setProperty("--li", i); });
    });

    function onRevealed(element) {
        if (element.classList.contains("result-row")) countUp(element);

        // Verzögerung nach dem Einblenden zurücksetzen, damit Hover sofort reagiert
        setTimeout(function () { element.style.setProperty("--si", 0); }, 1600);
    }

    if ("IntersectionObserver" in window) {
        const revealer = new IntersectionObserver(function (entries) {
            let batch = 0;
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                entry.target.style.setProperty("--si", batch++);
                entry.target.classList.add("is-visible");
                revealer.unobserve(entry.target);
                onRevealed(entry.target);
            });
        }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

        revealTargets.forEach(function (el) { revealer.observe(el); });
    } else {
        revealTargets.forEach(function (el) { el.classList.add("is-visible"); });
    }


    /* ------------------------------------------------------------------
       Scroll-gekoppelte Details
       ------------------------------------------------------------------ */

    const numberedSections = Array.from(document.querySelectorAll(".content-section, .semester-section, .contact-section"))
        .map(function (section) {
            return { section: section, index: section.querySelector(".section-index") };
        })
        .filter(function (item) { return item.index; });

    const timelines = Array.from(document.querySelectorAll(".timeline")).map(function (line) {
        return { el: line, items: Array.from(line.querySelectorAll(":scope > article")) };
    });

    const scrubTitles = Array.from(document.querySelectorAll(".scrub-title")).map(function (title) {
        return { el: title, words: Array.from(title.querySelectorAll(".word")) };
    });

    function updateScrollLinked() {
        const vh = window.innerHeight;

        if (!motionOK()) {
            timelines.forEach(function (t) {
                t.el.style.setProperty("--tp", 1);
                t.items.forEach(function (item) { item.classList.add("is-passed"); });
            });
            scrubTitles.forEach(function (s) {
                s.words.forEach(function (w) { w.classList.add("is-lit"); });
            });
            return;
        }

        numberedSections.forEach(function (item) {
            const r = item.section.getBoundingClientRect();
            if (r.bottom < 0 || r.top > vh) return;
            const p = clamp((vh * 0.85 - r.top) / Math.max(1, r.height * 0.9), 0, 1);
            item.index.style.setProperty("--fill", (p * 100).toFixed(1) + "%");
        });

        timelines.forEach(function (t) {
            const r = t.el.getBoundingClientRect();
            if (r.bottom < -100 || r.top > vh + 100) return;
            const p = clamp((vh * 0.62 - r.top) / Math.max(1, r.height), 0, 1);
            t.el.style.setProperty("--tp", p.toFixed(4));
            t.items.forEach(function (item) {
                item.classList.toggle("is-passed", item.getBoundingClientRect().top + 30 < vh * 0.62);
            });
        });

        scrubTitles.forEach(function (s) {
            const r = s.el.getBoundingClientRect();
            const p = clamp((vh * 0.88 - r.top) / (vh * 0.42), 0, 1);
            const lit = Math.round(p * s.words.length);
            s.words.forEach(function (w, i) { w.classList.toggle("is-lit", i < lit); });
        });
    }


    /* ------------------------------------------------------------------
       Scroll-Schleife
       ------------------------------------------------------------------ */

    let scrollTicking = false;

    function onScroll() {
        if (scrollTicking) return;
        scrollTicking = true;
        requestAnimationFrame(function () {
            updateHeader();
            updateScrollLinked();
            scrollTicking = false;
        });
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    reduceMotion.addEventListener("change", onScroll);
    updateHeader();
    updateScrollLinked();


    /* ------------------------------------------------------------------
       Punktefeld im Einstieg: aus Unordnung wird Struktur
       ------------------------------------------------------------------ */

    function Field(band) {
        const canvas = document.createElement("canvas");
        canvas.className = "field";
        canvas.setAttribute("aria-hidden", "true");
        band.insertBefore(canvas, band.firstChild);

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        let width = 0;
        let height = 0;
        let dpr = 1;
        let count = 0;
        let hx, hy, x, y, vx, vy, heat;
        let running = false;
        let visible = true;
        const pointer = { x: -9999, y: -9999, active: false };
        const ripples = [];
        let inkColor = "rgba(22,20,29,.26)";
        let hotColor = "#ff4f1f";

        function readColors() {
            const style = getComputedStyle(band);
            inkColor = style.getPropertyValue("--field-ink").trim() || inkColor;
            hotColor = style.getPropertyValue("--field-hot").trim() || hotColor;
        }

        function build(scatter) {
            const rect = band.getBoundingClientRect();
            width = Math.max(1, Math.round(rect.width));
            height = Math.max(1, Math.round(rect.height));
            dpr = Math.min(2, window.devicePixelRatio || 1);
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            const gap = width < 700 ? 22 : 28;
            const cols = Math.ceil(width / gap) + 1;
            const rows = Math.ceil(height / gap) + 1;
            const offX = (width - (cols - 1) * gap) / 2;
            const offY = (height - (rows - 1) * gap) / 2;

            count = cols * rows;
            hx = new Float32Array(count);
            hy = new Float32Array(count);
            x = new Float32Array(count);
            y = new Float32Array(count);
            vx = new Float32Array(count);
            vy = new Float32Array(count);
            heat = new Float32Array(count);

            let i = 0;
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    hx[i] = offX + c * gap;
                    hy[i] = offY + r * gap;
                    if (scatter) {
                        const a = Math.random() * Math.PI * 2;
                        const d = 40 + Math.random() * 220;
                        x[i] = hx[i] + Math.cos(a) * d;
                        y[i] = hy[i] + Math.sin(a) * d;
                    } else {
                        x[i] = hx[i];
                        y[i] = hy[i];
                    }
                    i++;
                }
            }
        }

        function draw() {
            ctx.clearRect(0, 0, width, height);

            ctx.fillStyle = inkColor;
            ctx.beginPath();
            for (let i = 0; i < count; i++) {
                if (heat[i] > 0.04) continue;
                ctx.rect(x[i] - 0.9, y[i] - 0.9, 1.8, 1.8);
            }
            ctx.fill();

            ctx.fillStyle = hotColor;
            for (let i = 0; i < count; i++) {
                const h = heat[i];
                if (h <= 0.04) continue;
                const s = 1.8 + h * 3.4;
                ctx.globalAlpha = 0.35 + h * 0.65;
                ctx.fillRect(x[i] - s / 2, y[i] - s / 2, s, s);
            }
            ctx.globalAlpha = 1;
        }

        function step(now) {
            if (!visible) {
                running = false;
                return;
            }

            const radius = width < 700 ? 110 : 170;
            let energy = 0;

            for (let r = ripples.length - 1; r >= 0; r--) {
                if (now - ripples[r].t > 1500) ripples.splice(r, 1);
            }

            for (let i = 0; i < count; i++) {
                let tx = hx[i];
                let ty = hy[i];
                let h = 0;

                if (pointer.active) {
                    const dx = hx[i] - pointer.x;
                    const dy = hy[i] - pointer.y;
                    const d = Math.sqrt(dx * dx + dy * dy);
                    if (d < radius && d > 0.01) {
                        const f = 1 - d / radius;
                        const push = f * f * 38;
                        tx += (dx / d) * push;
                        ty += (dy / d) * push;
                        h = f;
                    }
                }

                for (let r = 0; r < ripples.length; r++) {
                    const rp = ripples[r];
                    const age = now - rp.t;
                    const ring = age * 0.75;
                    const dx = hx[i] - rp.x;
                    const dy = hy[i] - rp.y;
                    const d = Math.sqrt(dx * dx + dy * dy);
                    const off = Math.abs(d - ring);
                    if (off < 60 && d > 0.01) {
                        const f = (1 - off / 60) * (1 - age / 1500);
                        tx += (dx / d) * f * 20;
                        ty += (dy / d) * f * 20;
                        h = Math.max(h, f);
                    }
                }

                vx[i] = (vx[i] + (tx - x[i]) * 0.07) * 0.8;
                vy[i] = (vy[i] + (ty - y[i]) * 0.07) * 0.8;
                x[i] += vx[i];
                y[i] += vy[i];
                heat[i] += (h - heat[i]) * 0.2;

                energy += Math.abs(vx[i]) + Math.abs(vy[i]) + heat[i];
            }

            draw();

            if (pointer.active || ripples.length || energy > 0.5) {
                requestAnimationFrame(step);
            } else {
                running = false;
            }
        }

        function wake() {
            if (running || !visible || !motionOK()) return;
            running = true;
            requestAnimationFrame(step);
        }

        function local(event) {
            const rect = band.getBoundingClientRect();
            return { x: event.clientX - rect.left, y: event.clientY - rect.top };
        }

        band.addEventListener("pointermove", function (event) {
            if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
            const p = local(event);
            pointer.x = p.x;
            pointer.y = p.y;
            pointer.active = true;
            wake();
        });

        band.addEventListener("pointerleave", function () {
            pointer.active = false;
            wake();
        });

        band.addEventListener("pointerdown", function (event) {
            const p = local(event);
            ripples.push({ x: p.x, y: p.y, t: performance.now() });
            wake();
        });

        if ("IntersectionObserver" in window) {
            new IntersectionObserver(function (entries) {
                visible = entries[0].isIntersecting;
                if (visible) wake();
            }).observe(band);
        }

        let resizeTimer = 0;
        let lastWidth = 0;
        function rebuild() {
            const w = Math.round(band.getBoundingClientRect().width);
            const h = Math.round(band.getBoundingClientRect().height);
            if (w === lastWidth && Math.abs(h - height) < 2) return;
            lastWidth = w;
            build(false);
            draw();
        }

        if ("ResizeObserver" in window) {
            new ResizeObserver(function () {
                clearTimeout(resizeTimer);
                resizeTimer = setTimeout(rebuild, 120);
            }).observe(band);
        }

        reduceMotion.addEventListener("change", function () {
            build(false);
            draw();
        });

        readColors();
        build(motionOK());
        lastWidth = width;
        draw();
        wake();
    }

    document.querySelectorAll(".title-band").forEach(function (band) { new Field(band); });


    /* ------------------------------------------------------------------
       Kinetische Schrift im Einstieg
       ------------------------------------------------------------------ */

    if (kineticChars.length) {
        const band = document.querySelector(".title-band");
        const kp = { x: -9999, y: -9999, active: false, pulse: 0, sweep: -1 };
        let kRunning = false;

        function measure() {
            kineticChars.forEach(function (c) {
                const r = c.el.getBoundingClientRect();
                c.cx = r.left + r.width / 2 + window.scrollX;
                c.cy = r.top + r.height / 2 + window.scrollY;
                c.size = parseFloat(getComputedStyle(c.el).fontSize) || 100;
            });
        }

        function kStep(now) {
            let busy = false;
            const sweepX = kp.sweep >= 0 ? kp.sweepFrom + (kp.sweepTo - kp.sweepFrom) * ((now - kp.sweep) / 1500) : null;
            if (kp.sweep >= 0 && now - kp.sweep > 1500) kp.sweep = -1;

            kineticChars.forEach(function (c) {
                const radius = c.size * 1.6;
                let target = 0;

                if (kp.active) {
                    const dx = c.cx - kp.x;
                    const dy = c.cy - kp.y;
                    const d = Math.sqrt(dx * dx + dy * dy);
                    target = Math.max(0, 1 - d / radius);
                }

                if (sweepX !== null) {
                    const d = Math.abs(c.cx - sweepX);
                    target = Math.max(target, Math.max(0, 1 - d / (c.size * 1.2)) * 0.85);
                }

                target = target * target;
                c.f += (target - c.f) * 0.16;
                if (Math.abs(target - c.f) > 0.002) busy = true;

                if (c.bold) {
                    c.el.style.setProperty("--wg", Math.round(760 - 540 * c.f));
                    c.el.style.setProperty("--wd", (100 - 24 * c.f).toFixed(1));
                } else {
                    c.el.style.setProperty("--ty", (-0.14 * c.size * c.f).toFixed(2) + "px");
                    c.el.style.setProperty("--tr", (-9 * c.f).toFixed(2) + "deg");
                }
            });

            if (busy || kp.active || kp.sweep >= 0) {
                requestAnimationFrame(kStep);
            } else {
                kRunning = false;
            }
        }

        function kWake() {
            if (kRunning || !motionOK()) return;
            kRunning = true;
            requestAnimationFrame(kStep);
        }

        function sweep() {
            if (!motionOK()) return;
            measure();
            const xs = kineticChars.map(function (c) { return c.cx; });
            kp.sweepFrom = Math.min.apply(null, xs) - 80;
            kp.sweepTo = Math.max.apply(null, xs) + 80;
            kp.sweep = performance.now();
            kWake();
        }

        if (band) {
            band.addEventListener("pointermove", function (event) {
                if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
                kp.x = event.clientX + window.scrollX;
                kp.y = event.clientY + window.scrollY;
                kp.active = true;
                kWake();
            });

            band.addEventListener("pointerleave", function () {
                kp.active = false;
                kWake();
            });

            // Auf Touch-Geräten löst ein Tippen auf den Namen eine Welle aus
            band.addEventListener("pointerdown", function (event) {
                if (event.pointerType === "mouse") return;
                if (event.target.closest(".kinetic-title")) sweep();
            });
        }

        window.addEventListener("resize", function () { measure(); }, { passive: true });
        window.addEventListener("load", measure);
        setTimeout(measure, 300);
        setTimeout(sweep, 1500);
    }


    /* ------------------------------------------------------------------
       Porträt reagiert auf den Zeiger
       ------------------------------------------------------------------ */

    const portrait = document.querySelector(".portrait-card");
    const heroBand = document.querySelector(".title-band");

    if (portrait && heroBand) {
        heroBand.addEventListener("pointermove", function (event) {
            if (!fine() || !motionOK()) return;
            const px = (event.clientX / window.innerWidth) * 2 - 1;
            const py = (event.clientY / window.innerHeight) * 2 - 1;
            portrait.style.setProperty("--px", px.toFixed(3));
            portrait.style.setProperty("--py", py.toFixed(3));
        });

        heroBand.addEventListener("pointerleave", function () {
            portrait.style.setProperty("--px", 0);
            portrait.style.setProperty("--py", 0);
        });
    }


    /* ------------------------------------------------------------------
       Magnetische Schaltflächen
       ------------------------------------------------------------------ */

    document.querySelectorAll(".magnetic").forEach(function (el) {
        el.addEventListener("pointermove", function (event) {
            if (!fine() || !motionOK()) return;
            const r = el.getBoundingClientRect();
            const dx = event.clientX - (r.left + r.width / 2);
            const dy = event.clientY - (r.top + r.height / 2);
            el.style.setProperty("--tx", (dx * 0.22).toFixed(1) + "px");
            el.style.setProperty("--ty", (dy * 0.32).toFixed(1) + "px");
        });

        el.addEventListener("pointerleave", function () {
            el.style.setProperty("--tx", "0px");
            el.style.setProperty("--ty", "0px");
        });
    });


    /* ------------------------------------------------------------------
       Neigen und Lichtkegel auf Karten
       ------------------------------------------------------------------ */

    document.querySelectorAll(".tilt").forEach(function (card) {
        card.addEventListener("pointermove", function (event) {
            if (!fine()) return;
            const r = card.getBoundingClientRect();
            const px = (event.clientX - r.left) / r.width;
            const py = (event.clientY - r.top) / r.height;
            card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
            card.style.setProperty("--my", (py * 100).toFixed(1) + "%");

            if (!motionOK()) return;
            card.classList.add("is-tilting");
            card.style.setProperty("--rx", ((0.5 - py) * 7).toFixed(2) + "deg");
            card.style.setProperty("--ry", ((px - 0.5) * 9).toFixed(2) + "deg");
        });

        card.addEventListener("pointerleave", function () {
            card.classList.remove("is-tilting");
            card.style.setProperty("--rx", "0deg");
            card.style.setProperty("--ry", "0deg");
        });
    });


    /* ------------------------------------------------------------------
       Farbflut ab Eintrittspunkt des Zeigers
       ------------------------------------------------------------------ */

    document.querySelectorAll(".flood").forEach(function (card) {
        function setOrigin(event) {
            const r = card.getBoundingClientRect();
            card.style.setProperty("--fx", ((event.clientX - r.left) / r.width * 100).toFixed(1) + "%");
            card.style.setProperty("--fy", ((event.clientY - r.top) / r.height * 100).toFixed(1) + "%");
        }
        card.addEventListener("pointerenter", setOrigin);
        card.addEventListener("pointerleave", setOrigin);
    });


    /* ------------------------------------------------------------------
       Noten: Balken und Hochzählen
       ------------------------------------------------------------------ */

    document.querySelectorAll(".result-row").forEach(function (row) {
        const grade = row.querySelector(".result-grade");
        if (!grade) return;

        if (grade.classList.contains("result-status")) {
            row.classList.add("is-running");
            return;
        }

        const value = parseFloat(grade.textContent.replace(",", "."));
        if (!isNaN(value)) row.style.setProperty("--g", value);
    });

    function countUp(row) {
        const grade = row.querySelector(".result-grade:not(.result-status)");
        if (!grade || !motionOK()) return;

        const original = grade.textContent;
        const value = parseFloat(original);
        if (isNaN(value)) return;

        const start = performance.now();
        const duration = 1100;
        const from = 1;

        grade.setAttribute("aria-hidden", "true");

        function frame(now) {
            const t = clamp((now - start) / duration, 0, 1);
            const eased = 1 - Math.pow(1 - t, 4);
            grade.textContent = (from + (value - from) * eased).toFixed(1);
            if (t < 1) {
                requestAnimationFrame(frame);
            } else {
                grade.textContent = original;
                grade.removeAttribute("aria-hidden");
            }
        }
        requestAnimationFrame(frame);
    }


    /* ------------------------------------------------------------------
       Cursor-Begleiter
       ------------------------------------------------------------------ */

    if (fine() && motionOK()) {
        const cursor = document.createElement("div");
        cursor.className = "cursor";
        cursor.setAttribute("aria-hidden", "true");
        document.body.appendChild(cursor);

        const target = { x: -100, y: -100 };
        const pos = { x: -100, y: -100 };
        let cRunning = false;

        function cStep() {
            pos.x += (target.x - pos.x) * 0.22;
            pos.y += (target.y - pos.y) * 0.22;
            cursor.style.setProperty("--cx", pos.x.toFixed(1) + "px");
            cursor.style.setProperty("--cy", pos.y.toFixed(1) + "px");

            if (Math.abs(target.x - pos.x) + Math.abs(target.y - pos.y) > 0.3) {
                requestAnimationFrame(cStep);
            } else {
                cRunning = false;
            }
        }

        document.addEventListener("pointermove", function (event) {
            if (event.pointerType !== "mouse") return;
            if (!motionOK()) {
                cursor.classList.remove("is-active");
                return;
            }
            target.x = event.clientX;
            target.y = event.clientY;
            cursor.classList.add("is-active");

            const interactive = event.target.closest("a, button, [tabindex='0']");
            cursor.classList.toggle("is-hover", Boolean(interactive));
            cursor.classList.toggle("on-signal", Boolean(event.target.closest(".contact-band, .certificate-card:nth-child(2)")));

            if (!cRunning) {
                cRunning = true;
                requestAnimationFrame(cStep);
            }
        }, { passive: true });

        document.addEventListener("pointerdown", function () { cursor.classList.add("is-down"); });
        document.addEventListener("pointerup", function () { cursor.classList.remove("is-down"); });
        document.documentElement.addEventListener("pointerleave", function () { cursor.classList.remove("is-active"); });
    }

})();
