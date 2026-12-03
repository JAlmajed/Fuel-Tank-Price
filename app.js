/* Bahrain Fuel Cost
   Reads prices.json, calculates the monthly cost, and saves your inputs on this device. */

(function () {
    "use strict";

    var STORE_KEY = "bahrain-fuel-cost-v3";

    var FUELS = [
        { id: "jayyid", name: "Jayyid 91" },
        { id: "mumtaz", name: "Mumtaz 95" },
        { id: "super", name: "Super 98" },
        { id: "diesel", name: "Diesel" }
    ];

    // Used only if prices.json cannot be loaded.
    var FALLBACK = {
        month: "November 2026",
        updated: "2026-11-05",
        prices: { jayyid: 0.235, mumtaz: 0.277, super: 0.410, diesel: 0.260 }
    };

    var DEFAULTS = { fuel: "jayyid", mode: "fill", tank: 45, fills: 1, amount: 5 };

    // Input id -> value it edits.
    var KEY = { tank: "tank", fills: "fills", amount: "amount" };

    var data = FALLBACK;        // latest official prices
    var saved = {};             // values stored on this device
    var state = {};
    var overrides = {};         // prices the user typed in, valid for data.month only

    function $(id) { return document.getElementById(id); }

    function f3(n) { return n.toFixed(3); }
    function f0(n) { return Math.round(n).toLocaleString("en-US"); }

    function positive(v) {
        var n = parseFloat(v);
        return isFinite(n) && n > 0 ? n : 0;
    }

    /* Storage */

    function load() {
        try {
            saved = JSON.parse(localStorage.getItem(STORE_KEY)) || {};
        } catch (e) {
            saved = {};
        }
    }

    function save() {
        try {
            localStorage.setItem(STORE_KEY, JSON.stringify({
                state: state,
                overrides: { month: data.month, prices: overrides }
            }));
        } catch (e) { /* private mode: ignore */ }
    }

    function initState() {
        var s = saved.state || {};
        state = {};
        Object.keys(DEFAULTS).forEach(function (k) {
            state[k] = s[k] !== undefined ? s[k] : DEFAULTS[k];
        });
        if (!FUELS.some(function (f) { return f.id === state.fuel; })) state.fuel = DEFAULTS.fuel;
        if (["fill", "price"].indexOf(state.mode) < 0) state.mode = DEFAULTS.mode;

        // Typed prices only count for the month they were typed in.
        var o = saved.overrides;
        overrides = o && o.month === data.month && o.prices ? o.prices : {};
    }

    /* Prices */

    function price(id) {
        if (overrides[id] > 0) return overrides[id];
        return data.prices[id];
    }

    /* Calculation */

    function usage() {
        return { litres: positive(state.tank) * positive(state.fills), km: 0 };
    }

    function fuelName(id) {
        return FUELS.filter(function (f) { return f.id === id; })[0].name;
    }

    /* Drawing */

    function buildFuelSelect() {
        var sel = $("fuel");
        sel.innerHTML = "";
        FUELS.forEach(function (f) {
            var o = document.createElement("option");
            o.value = f.id;
            o.textContent = f.name + " · " + f3(price(f.id)) + " BHD/L";
            sel.appendChild(o);
        });
        sel.value = state.fuel;
    }

    function buildPriceInputs() {
        var box = $("priceInputs");
        box.innerHTML = "";
        FUELS.forEach(function (f) {
            var label = document.createElement("label");
            label.setAttribute("for", "price-" + f.id);
            label.textContent = f.name;

            var input = document.createElement("input");
            input.id = "price-" + f.id;
            input.type = "number";
            input.inputMode = "decimal";
            input.step = "0.001";
            input.min = "0";
            input.value = f3(price(f.id));
            input.addEventListener("input", function () {
                var v = parseFloat(input.value);
                if (isFinite(v) && v > 0) overrides[f.id] = v;
                else delete overrides[f.id];
                render(true);
            });

            label.appendChild(input);
            box.appendChild(label);
        });
    }

    function setStats(vals, labels) {
        var ids = ["litres", "perDay", "perKm", "year"];
        for (var i = 0; i < 4; i++) {
            var shown = i < vals.length;
            $(ids[i]).parentNode.hidden = !shown;
            if (shown) {
                $(ids[i]).textContent = vals[i];
                $("sl" + (i + 1)).textContent = labels[i];
            }
        }
        $("stats").className = "stats c" + vals.length;
    }

    function render(keepPriceBoxes) {
        var p = price(state.fuel);
        var byPrice = state.mode === "price";
        var rows;

        $("fuelLine").textContent = fuelName(state.fuel) + " at " + f3(p) + " BHD per litre";

        if (byPrice) {
            var amount = positive(state.amount);
            var litres = p > 0 ? amount / p : 0;

            $("resultLabel").textContent = "Litres you get";
            $("month").textContent = litres.toFixed(2);
            $("unit").textContent = "L";
            setStats(
                [f3(amount), f3(p), p > 0 ? (1 / p).toFixed(2) : "-"],
                ["BHD you pay", "BHD / litre", "litres per 1 BHD"]
            );

            $("cmpTitle").textContent = "Same amount, other fuels";
            rows = FUELS.map(function (f) {
                var l = amount / price(f.id);
                return '<div class="row' + (f.id === state.fuel ? " on" : "") + '">' +
                    '<div class="name">' + f.name + '<small>' + f3(price(f.id)) + ' BHD/L</small></div>' +
                    '<div class="val">' + l.toFixed(2) + '<small>litres</small></div>' +
                    '<div class="val">' + (1 / price(f.id)).toFixed(2) + '<small>per 1 BHD</small></div>' +
                    '</div>';
            });
        } else {
            var u = usage();
            var month = u.litres * p;

            $("resultLabel").textContent = "Estimated per month";
            $("month").textContent = f3(month);
            $("unit").textContent = "BHD";
            setStats([u.litres.toFixed(1)], ["litres / month"]);

            $("cmpTitle").textContent = "Same use, other fuels";
            rows = FUELS.map(function (f) {
                var m = u.litres * price(f.id);
                return '<div class="row two' + (f.id === state.fuel ? " on" : "") + '">' +
                    '<div class="name">' + f.name + '<small>' + f3(price(f.id)) + ' BHD/L</small></div>' +
                    '<div class="val">' + f3(m) + '<small>per month</small></div>' +
                    '</div>';
            });
        }
        $("compare").innerHTML = rows.join("");

        // Fuel list text shows prices too.
        var sel = $("fuel");
        for (var i = 0; i < sel.options.length; i++) {
            sel.options[i].textContent = FUELS[i].name + " · " + f3(price(FUELS[i].id)) + " BHD/L";
        }

        renderLast();

        if (!keepPriceBoxes) buildPriceInputs();
        showMode();
        save();
    }

    function lastMonth() {
        var h = data.history;
        if (!h || !h.length || !h[0].prices) return null;
        var ok = FUELS.every(function (f) { return h[0].prices[f.id] > 0; });
        return ok ? h[0] : null;
    }

    function fils(n) {
        var v = Math.round(n * 1000);
        return (v > 0 ? "+" : v < 0 ? "-" : "") + Math.abs(v) + " fils";
    }

    function trend(v, tol) {
        return Math.abs(v) < tol ? "same" : v > 0 ? "up" : "down";
    }

    function sign(n, text) {
        return (n > 0 ? "+" : "-") + text;
    }

    function renderLast() {
        var last = lastMonth();
        $("lastSection").hidden = !last;
        $("lastLine").hidden = !last;
        if (!last) return;

        var byPrice = state.mode === "price";
        var amount = positive(state.amount);
        var u = byPrice ? null : usage();
        var nowP = price(state.fuel), beforeP = last.prices[state.fuel];
        var line;

        if (byPrice) {
            var lNow = amount / nowP, lBefore = amount / beforeP, d = lNow - lBefore;
            var dText = Math.abs(d) < 0.005 ? "no change" : sign(d, Math.abs(d).toFixed(2) + " L");
            line = "Last month (" + last.month + "): <b>" + lBefore.toFixed(2) + " L</b> &middot; " + dText;
        } else {
            var cost = u.litres * nowP, lastCost = u.litres * beforeP, diff = cost - lastCost;
            var diffText = Math.abs(diff) < 0.0005 ? "no change" : sign(diff, f3(Math.abs(diff)) + " BHD");
            line = "Last month (" + last.month + "): <b>" + f3(lastCost) + " BHD</b> &middot; " + diffText;
        }
        $("lastLine").innerHTML = line;

        $("lastTitle").textContent = "Compared with " + last.month;
        $("lastCompare").innerHTML = FUELS.map(function (f) {
            var now = price(f.id), before = last.prices[f.id];
            var change = now - before;                         // BHD per litre
            var litresBefore = byPrice ? amount / before : u.litres;
            var spendBefore = byPrice ? amount : u.litres * before;
            var costDiff = litresBefore * change;              // same litres, new price
            var litreDiff = spendBefore / now - litresBefore;  // same money, new price

            var k1 = trend(change, 0.0005), k2 = trend(costDiff, 0.0005);
            var k3 = Math.abs(litreDiff) < 0.005 ? "same" : litreDiff > 0 ? "down" : "up"; // more litres is good

            var t1 = k1 === "same" ? "0 fils" : fils(change);
            var t2 = k2 === "same" ? "0.000" : sign(costDiff, f3(Math.abs(costDiff)));
            var t3 = k3 === "same" ? "0.00 L" : sign(litreDiff, Math.abs(litreDiff).toFixed(2) + " L");

            return '<div class="row four' + (f.id === state.fuel ? " on" : "") + '">' +
                '<div class="name">' + f.name + '<small>' + f3(before) + ' &rarr; ' + f3(now) + '</small></div>' +
                '<div class="val chg ' + k1 + '">' + t1 + '<small>per litre</small></div>' +
                '<div class="val chg ' + k2 + '">' + t2 + '<small>' + (byPrice ? "BHD, same L" : "BHD / month") + '</small></div>' +
                '<div class="val chg ' + k3 + '">' + t3 + '<small>same spend</small></div>' +
                '</div>';
        }).join("");
    }

    function showMode() {
        $("fillInputs").hidden = state.mode !== "fill";
        $("amountInputs").hidden = state.mode !== "price";
        $("modeFill").setAttribute("aria-pressed", String(state.mode === "fill"));
        $("modePrice").setAttribute("aria-pressed", String(state.mode === "price"));
    }

    function fillInputs() {
        Object.keys(KEY).forEach(function (id) {
            $(id).value = state[KEY[id]];
        });
    }

    function writeNote() {
        var text = "Rates set by the Fuel Pricing and Monitoring Committee for " + data.month +
            ". Bahrain resets them every month.";
        if (data.updated) text += " Prices last checked " + data.updated + ".";
        if (Object.keys(overrides).length) text += " You are using some prices you typed in.";
        $("note").textContent = text;
    }

    /* Events */

    function bind() {
        $("fuel").addEventListener("change", function () {
            state.fuel = $("fuel").value;
            render(true);
        });

        $("modeFill").addEventListener("click", function () { state.mode = "fill"; render(true); });
        $("modePrice").addEventListener("click", function () { state.mode = "price"; render(true); });

        Object.keys(KEY).forEach(function (id) {
            $(id).addEventListener("input", function () {
                var v = parseFloat($(id).value);
                state[KEY[id]] = isFinite(v) && v > 0 ? v : 0;
                render(true);
            });
        });

        var steppers = document.querySelectorAll(".stepper button");
        Array.prototype.forEach.call(steppers, function (b) {
            b.addEventListener("click", function () {
                var key = KEY[b.getAttribute("data-target")];
                var step = parseFloat(b.getAttribute("data-step"));
                state[key] = Math.max(0, Math.round((positive(state[key]) + step) * 100) / 100);
                fillInputs();
                render(true);
            });
        });

        $("resetPrices").addEventListener("click", function () {
            overrides = {};
            buildFuelSelect();
            render(false);
            writeNote();
        });

        $("resetAll").addEventListener("click", function () {
            overrides = {};
            Object.keys(DEFAULTS).forEach(function (k) { state[k] = DEFAULTS[k]; });
            $("fuel").value = state.fuel;
            fillInputs();
            render(false);
            writeNote();
        });
    }

    function start() {
        load();
        initState();
        buildFuelSelect();
        fillInputs();
        bind();
        render(false);
        writeNote();
    }

    function usePrices(d) {
        var ok = d && d.prices && FUELS.every(function (f) { return d.prices[f.id] > 0; });
        if (ok) data = d;
    }

    fetch("prices.json", { cache: "no-store" })
        .then(function (r) { return r.json(); })
        .then(usePrices)
        .catch(function () {})
        .then(start);
})();
