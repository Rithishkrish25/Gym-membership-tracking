/* Polish interactions (2026-12-16): custom tooltips, cursor light on
   heroes, member-card flip, seat-fill animation, staggered reveal.
   Shared by the Spring Boot app and the Vercel preview. Uses event
   delegation + MutationObserver so SPA re-renders in the preview keep
   working. All motion respects prefers-reduced-motion. */
(function () {
    "use strict";
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var finePointer = window.matchMedia("(pointer: fine)").matches;

    /* ---------- Custom tooltip for title / data-tip elements ------ */
    var tip = document.createElement("div");
    tip.className = "polish-tip";
    tip.setAttribute("role", "tooltip");
    document.body.appendChild(tip);
    var tipTarget = null;
    function showTip(el) {
        var text = el.getAttribute("data-tip") || el.getAttribute("title");
        if (!text) return;
        if (el.hasAttribute("title")) {           /* suppress native tip */
            el.setAttribute("data-tip", text);
            el.removeAttribute("title");
        }
        tip.textContent = text;
        var r = el.getBoundingClientRect();
        tip.style.left = (r.left + r.width / 2) + "px";
        tip.style.top = r.top + "px";
        tip.classList.add("show");
        tipTarget = el;
    }
    function hideTip() { tip.classList.remove("show"); tipTarget = null; }
    var TIP_SEL = ".heat-cell, .bar-fill, .mini-fill, [data-tip]";
    document.addEventListener("mouseover", function (e) {
        var el = e.target.closest ? e.target.closest(TIP_SEL) : null;
        if (el && el !== tipTarget) showTip(el);
    });
    document.addEventListener("mouseout", function (e) {
        if (tipTarget && !tipTarget.contains(e.relatedTarget)) hideTip();
    });
    document.addEventListener("focusin", function (e) {
        var el = e.target.closest ? e.target.closest(TIP_SEL) : null;
        if (el) showTip(el);
    });
    document.addEventListener("focusout", hideTip);
    window.addEventListener("scroll", hideTip, true);

    /* ---------- Cursor-follow light on heroes --------------------- */
    if (finePointer && !reduced) {
        document.addEventListener("pointermove", function (e) {
            var hero = e.target.closest ? e.target.closest(".page-hero, .login-wrap") : null;
            if (!hero) return;
            if (!hero.querySelector(".polish-light")) {
                var layer = document.createElement("div");
                layer.className = "polish-light";
                layer.setAttribute("aria-hidden", "true");
                hero.appendChild(layer);
            }
            var r = hero.getBoundingClientRect();
            hero.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100) + "%");
            hero.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100) + "%");
        }, { passive: true });
    }

    /* ---------- Member card flip -> highlight member code --------- */
    document.addEventListener("click", function (e) {
        var card = e.target.closest ? e.target.closest(".member-3d-card") : null;
        if (!card || reduced) return;
        card.classList.remove("polish-flip");
        void card.offsetWidth;                    /* restart animation */
        card.classList.add("polish-flip");
        var code = document.querySelector(".member-code-block");
        if (code) {
            setTimeout(function () {
                code.classList.remove("polish-pulse");
                void code.offsetWidth;
                code.classList.add("polish-pulse");
            }, 380);
        }
    });

    /* ---------- Seat-fill + reveal stagger (re-run on SPA render) - */
    function enhance(root) {
        root.querySelectorAll(".seat-fill:not([data-polished])").forEach(function (el) {
            el.setAttribute("data-polished", "1");
            if (reduced) return;
            var target = el.style.width;
            if (!target) return;
            el.style.width = "0%";
            requestAnimationFrame(function () {
                requestAnimationFrame(function () { el.style.width = target; });
            });
        });
        if (!reduced) {
            root.querySelectorAll(".cards > *, .plan-grid > *, .class-grid > *, .showcase-grid > *")
                .forEach(function (el, i) {
                    if (el.dataset.polishStagger) return;
                    el.dataset.polishStagger = "1";
                    el.style.animationDelay = Math.min(i, 8) * 55 + "ms";
                });
        }
    }
    enhance(document);
    var pending = false;
    new MutationObserver(function () {
        if (pending) return;
        pending = true;
        requestAnimationFrame(function () { pending = false; enhance(document); });
    }).observe(document.body, { childList: true, subtree: true });
})();
