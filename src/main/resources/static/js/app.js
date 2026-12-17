/* =====================================================================
   Gym Membership and Fitness Tracker — app.js
   Vanilla JavaScript only (no libraries, works fully offline):
   3D tilt cards, count-up numbers, Ctrl+K command palette,
   notification bell, confetti celebration, live clock, magnetic
   buttons, login parallax and toast auto-hide.
   Every effect respects prefers-reduced-motion and touch devices.
   ===================================================================== */
(function () {
    'use strict';

    document.documentElement.classList.add('js');
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    /* ---------------- Toast auto-hide ---------------- */
    var toast = document.getElementById('toast');
    if (toast) {
        setTimeout(function () {
            toast.classList.add('toast-hide');
            setTimeout(function () { toast.remove(); }, 450);
        }, 4600);
        // Celebrate check-in / renewal success with a confetti burst.
        var toastText = toast.textContent.toLowerCase();
        if (toastText.indexOf('checked in') !== -1 ||
                toastText.indexOf('renewed') !== -1 ||
                toastText.indexOf('bulk check-in') !== -1) {
            setTimeout(confettiBurst, 250);
        }
    }
    // Receipt page asks for a celebration with data-celebrate="1".
    if (document.querySelector('[data-celebrate="1"]')) {
        setTimeout(confettiBurst, 350);
    }

    /* ---------------- Confetti (canvas particles) ----------------
       Small teal/lime burst from the top centre. Runs once, removes
       its canvas when done, and never runs with reduced motion. */
    function confettiBurst() {
        if (reducedMotion) return;
        var canvas = document.createElement('canvas');
        canvas.className = 'confetti-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        document.body.appendChild(canvas);
        var ctx = canvas.getContext('2d');
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        var colours = ['#0E7C6B', '#7FB069', '#0B3D36', '#E4B95B', '#7FB8AC'];
        var pieces = [];
        for (var i = 0; i < 45; i++) {
            pieces.push({
                x: canvas.width / 2 + (Math.random() - 0.5) * canvas.width * 0.5,
                y: -20 - Math.random() * canvas.height * 0.25,
                w: 6 + Math.random() * 6,
                h: 8 + Math.random() * 8,
                vy: 2.2 + Math.random() * 3.2,
                vx: (Math.random() - 0.5) * 2.4,
                angle: Math.random() * Math.PI,
                spin: (Math.random() - 0.5) * 0.22,
                colour: colours[i % colours.length]
            });
        }
        var start = null;
        function frame(timestamp) {
            if (!start) start = timestamp;
            var elapsed = timestamp - start;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            pieces.forEach(function (p) {
                p.y += p.vy;
                p.x += p.vx + Math.sin((elapsed / 300) + p.angle) * 0.8;
                p.angle += p.spin;
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.angle);
                ctx.fillStyle = p.colour;
                ctx.globalAlpha = elapsed > 2200 ? Math.max(0, 1 - (elapsed - 2200) / 600) : 1;
                ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
                ctx.restore();
            });
            if (elapsed < 2900) {
                requestAnimationFrame(frame);
            } else {
                canvas.remove();
            }
        }
        requestAnimationFrame(frame);
    }
    window.gymConfetti = confettiBurst;

    /* ---------------- 3D tilt cards ----------------
       Elements with class "tilt" rotate towards the cursor (max 8
       degrees). The --mx/--my CSS variables move a radial glare
       highlight across the card. Desktop fine-pointer only. */
    if (finePointer && !reducedMotion) {
        document.querySelectorAll('.tilt').forEach(function (el) {
            el.addEventListener('mousemove', function (event) {
                var rect = el.getBoundingClientRect();
                var px = (event.clientX - rect.left) / rect.width;
                var py = (event.clientY - rect.top) / rect.height;
                var rotateY = (px - 0.5) * 16;   // -8deg .. +8deg
                var rotateX = (0.5 - py) * 16;
                el.style.transform = 'perspective(900px) rotateX(' + rotateX.toFixed(2) +
                    'deg) rotateY(' + rotateY.toFixed(2) + 'deg) translateY(-3px)';
                el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
                el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
            });
            el.addEventListener('mouseleave', function () {
                el.style.transform = '';
            });
        });
    }

    /* ---------------- Magnetic primary buttons ----------------
       Buttons with class "magnetic" drift a few pixels towards the
       cursor and spring back on leave. Subtle on purpose. */
    if (finePointer && !reducedMotion) {
        document.querySelectorAll('.magnetic').forEach(function (el) {
            el.addEventListener('mousemove', function (event) {
                var rect = el.getBoundingClientRect();
                var dx = event.clientX - (rect.left + rect.width / 2);
                var dy = event.clientY - (rect.top + rect.height / 2);
                el.style.transform = 'translate(' + (dx * 0.14).toFixed(1) + 'px,' +
                    (dy * 0.22).toFixed(1) + 'px)';
            });
            el.addEventListener('mouseleave', function () {
                el.style.transform = '';
            });
        });
    }

    /* ---------------- Count-up numbers ----------------
       Elements with data-count="123" animate 0 -> 123 on load.
       data-count-format="inr" prefixes the rupee sign and groups
       digits the Indian way (e.g. ₹12,499). */
    document.querySelectorAll('[data-count]').forEach(function (el) {
        var target = parseFloat(el.getAttribute('data-count')) || 0;
        var decimals = (el.getAttribute('data-count').split('.')[1] || '').length;
        var format = el.getAttribute('data-count-format');
        function render(value) {
            var text = decimals > 0 ? value.toFixed(decimals)
                : Math.round(value).toLocaleString('en-IN');
            el.textContent = format === 'inr' ? '₹' + text : text;
        }
        if (reducedMotion || target === 0) { render(target); return; }
        var duration = 1100;
        var startTime = null;
        function step(timestamp) {
            if (!startTime) startTime = timestamp;
            var progress = Math.min((timestamp - startTime) / duration, 1);
            // easeOutCubic: fast start, gentle landing
            var eased = 1 - Math.pow(1 - progress, 3);
            render(target * eased);
            if (progress < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
    });

    /* ---------------- Live clock ---------------- */
    var clockEls = document.querySelectorAll('[data-clock]');
    if (clockEls.length) {
        var tickClock = function () {
            var now = new Date();
            var text = now.toLocaleTimeString('en-IN',
                { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true });
            clockEls.forEach(function (el) { el.textContent = text; });
        };
        tickClock();
        setInterval(tickClock, 1000);
    }

    /* ---------------- Notification bell dropdown ---------------- */
    var bellBtn = document.getElementById('bellBtn');
    var bellPanel = document.getElementById('bellPanel');
    if (bellBtn && bellPanel) {
        bellBtn.addEventListener('click', function (event) {
            event.stopPropagation();
            var open = bellPanel.classList.toggle('open');
            bellBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
        document.addEventListener('click', function (event) {
            if (!bellPanel.contains(event.target)) {
                bellPanel.classList.remove('open');
                bellBtn.setAttribute('aria-expanded', 'false');
            }
        });
        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape') bellPanel.classList.remove('open');
        });
    }

    /* ---------------- Login parallax ----------------
       Decorative login shapes carry data-parallax="depth"; they drift
       opposite the cursor by depth pixels. */
    var parallaxEls = document.querySelectorAll('[data-parallax]');
    if (parallaxEls.length && finePointer && !reducedMotion) {
        document.addEventListener('mousemove', function (event) {
            var nx = event.clientX / window.innerWidth - 0.5;
            var ny = event.clientY / window.innerHeight - 0.5;
            parallaxEls.forEach(function (el) {
                var depth = parseFloat(el.getAttribute('data-parallax')) || 10;
                el.style.setProperty('--px', (-nx * depth).toFixed(1) + 'px');
                el.style.setProperty('--py', (-ny * depth).toFixed(1) + 'px');
            });
        });
    }

    /* ---------------- Scroll reveal (IntersectionObserver) ----------------
       .reveal elements fade/slide in as they enter the viewport,
       staggered within each batch. Panels and cards get .reveal
       automatically. Classes are removed after the transition so
       3D tilt transforms stay snappy. Reduced motion: all visible. */
    document.querySelectorAll('.panel, .card, .insight-card, .plan-card, .diet-card')
        .forEach(function (el) { el.classList.add('reveal'); });
    var revealEls = document.querySelectorAll('.reveal');
    if (reducedMotion || !('IntersectionObserver' in window)) {
        revealEls.forEach(function (el) { el.classList.add('in-view'); });
    } else {
        var revealObserver = new IntersectionObserver(function (entries) {
            var shown = 0;
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                var el = entry.target;
                var delay = Math.min(shown * 70, 350);
                shown += 1;
                el.style.transitionDelay = delay + 'ms';
                el.classList.add('in-view');
                revealObserver.unobserve(el);
                setTimeout(function () {
                    el.classList.remove('reveal', 'in-view');
                    el.style.transitionDelay = '';
                }, 980 + delay);
            });
        }, { threshold: 0.10, rootMargin: '0px 0px -5% 0px' });
        revealEls.forEach(function (el) { revealObserver.observe(el); });
    }

    /* ---------------- Hero photo parallax ----------------
       Dashboard/My hero and page header photos drift opposite the
       cursor (mouse) and shift subtly on scroll. The CSS transform
       combines --hpx/--hpy (mouse) and --hsy (scroll) with a fixed
       scale so photo edges never show. */
    var heroImgs = document.querySelectorAll('[data-parallax-img]');
    if (heroImgs.length && !reducedMotion) {
        if (finePointer) {
            heroImgs.forEach(function (img) {
                var zone = img.parentElement;
                if (!zone) return;
                zone.addEventListener('mousemove', function (event) {
                    var rect = zone.getBoundingClientRect();
                    var nx = (event.clientX - rect.left) / rect.width - 0.5;
                    var ny = (event.clientY - rect.top) / rect.height - 0.5;
                    img.style.setProperty('--hpx', (-nx * 15).toFixed(1) + 'px');
                    img.style.setProperty('--hpy', (-ny * 8).toFixed(1) + 'px');
                });
                zone.addEventListener('mouseleave', function () {
                    img.style.setProperty('--hpx', '0px');
                    img.style.setProperty('--hpy', '0px');
                });
            });
        }
        var scrollTicking = false;
        var updateHeroScroll = function () {
            scrollTicking = false;
            heroImgs.forEach(function (img) {
                var rect = img.parentElement.getBoundingClientRect();
                if (rect.bottom < 0 || rect.top > window.innerHeight) return;
                var ratio = (rect.top + rect.height / 2 - window.innerHeight / 2) /
                    window.innerHeight;
                ratio = Math.max(-1, Math.min(1, ratio));
                img.style.setProperty('--hsy', (ratio * -11).toFixed(1) + 'px');
            });
        };
        window.addEventListener('scroll', function () {
            if (!scrollTicking) {
                scrollTicking = true;
                requestAnimationFrame(updateHeroScroll);
            }
        }, { passive: true });
        updateHeroScroll();
    }

    /* ---------------- Login glass-card tilt ----------------
       The frosted login card tilts a few degrees towards the cursor
       while the photo drifts the opposite way (data-parallax). */
    var loginWrap = document.querySelector('.login-wrap');
    var loginCard = document.getElementById('loginCard');
    if (loginWrap && loginCard && finePointer && !reducedMotion) {
        loginWrap.addEventListener('mousemove', function (event) {
            var nx = event.clientX / window.innerWidth - 0.5;
            var ny = event.clientY / window.innerHeight - 0.5;
            loginCard.style.transform = 'rotateY(' + (nx * 7).toFixed(2) +
                'deg) rotateX(' + (-ny * 5).toFixed(2) + 'deg)';
        });
        loginWrap.addEventListener('mouseleave', function () {
            loginCard.style.transform = '';
        });
    }

    /* ---------------- Demo login quick-fill chips ---------------- */
    document.querySelectorAll('[data-fill-user]').forEach(function (chip) {
        chip.addEventListener('click', function () {
            var user = document.getElementById('username');
            var pass = document.getElementById('password');
            if (user) user.value = chip.getAttribute('data-fill-user');
            if (pass) pass.value = chip.getAttribute('data-fill-pass');
            document.querySelectorAll('[data-fill-user]').forEach(function (c) {
                c.classList.toggle('selected', c === chip);
            });
            if (pass) pass.focus();
        });
    });

    /* ---------------- Command palette (Ctrl/Cmd + K) ----------------
       Pages come from the sidebar links already on the page, so the
       list is automatically role-aware. Members come from the
       staff-only JSON endpoint /api/members/search. Arrow keys move,
       Enter opens, Esc closes. */
    var palette = document.getElementById('commandPalette');
    if (palette) {
        var paletteInput = document.getElementById('paletteInput');
        var paletteList = document.getElementById('paletteList');
        var pageLinks = [];
        document.querySelectorAll('.side-nav a').forEach(function (a) {
            var label = a.textContent.trim().replace(/\s+/g, ' ');
            if (label && pageLinks.every(function (p) { return p.href !== a.href; })) {
                pageLinks.push({ label: label, href: a.href, kind: 'Page' });
            }
        });
        var items = [];
        var selected = 0;
        var memberResults = [];
        var searchTimer = null;

        function renderPalette(query) {
            var q = (query || '').trim().toLowerCase();
            items = pageLinks.filter(function (p) {
                return !q || p.label.toLowerCase().indexOf(q) !== -1;
            }).concat(memberResults.map(function (m) {
                return {
                    label: m.name,
                    detail: m.email + ' · ' + m.status,
                    href: '/members/' + m.id,
                    kind: 'Member'
                };
            }));
            selected = Math.min(selected, Math.max(items.length - 1, 0));
            paletteList.innerHTML = '';
            if (!items.length) {
                var empty = document.createElement('div');
                empty.className = 'palette-empty';
                empty.textContent = 'No matches. Try a page name or member name.';
                paletteList.appendChild(empty);
                return;
            }
            items.forEach(function (item, index) {
                var row = document.createElement('button');
                row.type = 'button';
                row.className = 'palette-item' + (index === selected ? ' selected' : '');
                var left = document.createElement('span');
                left.className = 'palette-label';
                left.textContent = item.label;
                if (item.detail) {
                    var detail = document.createElement('small');
                    detail.textContent = item.detail;
                    left.appendChild(detail);
                }
                var kind = document.createElement('span');
                kind.className = 'palette-kind';
                kind.textContent = item.kind;
                row.appendChild(left);
                row.appendChild(kind);
                row.addEventListener('click', function () {
                    window.location.href = item.href;
                });
                row.addEventListener('mousemove', function () {
                    if (selected !== index) { selected = index; renderPalette(paletteInput.value); }
                });
                paletteList.appendChild(row);
            });
        }

        function openPalette() {
            palette.classList.add('open');
            paletteInput.value = '';
            memberResults = [];
            selected = 0;
            renderPalette('');
            setTimeout(function () { paletteInput.focus(); }, 30);
        }
        function closePalette() {
            palette.classList.remove('open');
        }

        document.addEventListener('keydown', function (event) {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                if (palette.classList.contains('open')) closePalette();
                else openPalette();
            }
        });
        var paletteBtn = document.getElementById('paletteBtn');
        if (paletteBtn) paletteBtn.addEventListener('click', openPalette);
        palette.addEventListener('click', function (event) {
            if (event.target === palette) closePalette();
        });

        paletteInput.addEventListener('input', function () {
            selected = 0;
            renderPalette(paletteInput.value);
            // Debounced member search (staff endpoint; members get 403
            // and simply see page results only).
            clearTimeout(searchTimer);
            var q = paletteInput.value.trim();
            if (q.length < 2 || palette.getAttribute('data-member-search') !== '1') {
                memberResults = []; renderPalette(q); return;
            }
            searchTimer = setTimeout(function () {
                fetch('/api/members/search?q=' + encodeURIComponent(q),
                        { headers: { 'Accept': 'application/json' } })
                    .then(function (response) {
                        return response.ok ? response.json() : [];
                    })
                    .then(function (data) {
                        memberResults = Array.isArray(data) ? data : [];
                        renderPalette(paletteInput.value);
                    })
                    .catch(function () { memberResults = []; });
            }, 180);
        });

        paletteInput.addEventListener('keydown', function (event) {
            if (event.key === 'ArrowDown') {
                event.preventDefault();
                selected = Math.min(selected + 1, items.length - 1);
                renderPalette(paletteInput.value);
            } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                selected = Math.max(selected - 1, 0);
                renderPalette(paletteInput.value);
            } else if (event.key === 'Enter') {
                event.preventDefault();
                if (items[selected]) window.location.href = items[selected].href;
            } else if (event.key === 'Escape') {
                closePalette();
            }
        });
    }
})();

/* === Dumbbell parallax (gentle, no particles) === */
function initMassFx() {
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (reduced || !fine) return;
    document.querySelectorAll('.db-stage').forEach(function (stage) {
        if (stage.dataset.massBound) return;
        stage.dataset.massBound = '1';
        var parallax = stage.querySelector('.db-parallax');
        if (!parallax) return;
        var zone = stage.closest('.login-wrap, .hero') || stage;
        zone.addEventListener('mousemove', function (e) {
            var r = zone.getBoundingClientRect();
            var nx = (e.clientX - r.left) / r.width - 0.5;
            var ny = (e.clientY - r.top) / r.height - 0.5;
            parallax.style.setProperty('--dbx', (nx * 10).toFixed(2) + 'deg');
            parallax.style.setProperty('--dby', (-ny * 6).toFixed(2) + 'deg');
        });
        zone.addEventListener('mouseleave', function () {
            parallax.style.setProperty('--dbx', '0deg');
            parallax.style.setProperty('--dby', '0deg');
        });
    });
}

initMassFx();
