/* Bahrain Fuel Price History
   Reads prices.json (current month plus history) and shows every month. */

(function () {
    "use strict";

    var FUELS = [
        { id: "jayyid", name: "Jayyid 91" },
        { id: "mumtaz", name: "Mumtaz 95" },
        { id: "super", name: "Super 98" },
        { id: "diesel", name: "Diesel" }
    ];

    var fuel = "jayyid";
    var entries = [];   // newest first; entries[0] is the current month

    function $(id) { return document.getElementById(id); }
    function f3(n) { return n.toFixed(3); }

    function shortMonth(name) {
        var p = String(name).split(" ");
        return p[0].slice(0, 3) + (p[1] ? " " + p[1].slice(2) : "");
    }

    function fils(n) {
        var v = Math.round(n * 1000);
        return (v > 0 ? "+" : v < 0 ? "-" : "") + Math.abs(v);
    }

    function fuelName(id) {
        return FUELS.filter(function (f) { return f.id === id; })[0].name;
    }

    function cls(change) {
        return Math.abs(change) < 0.0005 ? "same" : change > 0 ? "up" : "down";
    }

    function load(d) {
        entries = [{ month: d.month, prices: d.prices, current: true, note: d.note }];
        (d.history || []).forEach(function (h) {
            if (h && h.prices) entries.push(h);
        });
    }

    function values() {
        return entries.map(function (e) { return e.prices[fuel]; });
    }

    function drawChart() {
        var W = 360, H = 224, L = 42, R = 16, T = 22, B = 40;
        var ordered = entries.slice().reverse();
        var vals = ordered.map(function (e) { return e.prices[fuel]; });
        var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
        var lo = Math.floor(min * 50) / 50, hi = Math.ceil(max * 50) / 50;
        if (hi - lo < 0.04) { hi = lo + 0.04; }

        function x(i) { return L + (ordered.length === 1 ? 0 : i * (W - L - R) / (ordered.length - 1)); }
        function y(v) { return T + (hi - v) * (H - T - B) / (hi - lo); }

        var svg = "";
        [lo, (lo + hi) / 2, hi].forEach(function (t) {
            svg += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(t) + '" y2="' + y(t) + '"/>' +
                '<text class="axis" x="' + (L - 6) + '" y="' + (y(t) + 3) + '" text-anchor="end">' + t.toFixed(2) + '</text>';
        });

        var pts = ordered.map(function (e, i) { return x(i).toFixed(1) + "," + y(vals[i]).toFixed(1); });
        svg += '<polyline class="line" points="' + pts.join(" ") + '"/>';

        ordered.forEach(function (e, i) {
            var last = i === ordered.length - 1;
            svg += '<circle class="dot' + (last ? " now" : "") + '" cx="' + x(i).toFixed(1) + '" cy="' + y(vals[i]).toFixed(1) +
                '" r="' + (last ? 5 : 3) + '"><title>' + e.month + ": " + f3(vals[i]) + ' BHD</title></circle>';
            svg += '<text class="axis" x="' + x(i).toFixed(1) + '" y="' + (H - 22) + '" text-anchor="middle">' + e.month.slice(0, 3) + '</text>';
            if (i === 0 || e.month.indexOf("January") === 0) {
                svg += '<text class="axis" x="' + x(i).toFixed(1) + '" y="' + (H - 9) + '" text-anchor="middle">&#8217;' + e.month.split(" ")[1].slice(2) + '</text>';
            }
        });

        var lx = x(ordered.length - 1), ly = y(vals[vals.length - 1]);
        svg += '<text class="val" x="' + (lx - 10) + '" y="' + (ly + 20) + '" text-anchor="end">' + f3(vals[vals.length - 1]) + '</text>';

        $("chart").innerHTML = svg;
        $("chart").setAttribute("aria-label", fuelName(fuel) + " price per litre by month");
    }

    function render() {
        var v = values();
        var now = v[0];
        var hiV = Math.max.apply(null, v), loV = Math.min.apply(null, v);
        var hiE = entries[v.indexOf(hiV)], loE = entries[v.indexOf(loV)];
        var first = v[v.length - 1], firstE = entries[entries.length - 1];

        $("label").textContent = fuelName(fuel) + " per litre now";
        $("now").textContent = f3(now);
        $("nowLine").textContent = entries[0].month;

        $("high").textContent = f3(hiV);
        $("highLabel").textContent = "highest (" + shortMonth(hiE.month) + ")";
        $("low").textContent = f3(loV);
        $("lowLabel").textContent = "lowest (" + shortMonth(loE.month) + ")";
        $("chg").textContent = fils(now - first) + " fils";
        $("chgLabel").textContent = "since " + shortMonth(firstE.month);
        $("count").textContent = entries.length;

        drawChart();

        renderPercent();
    }

    function renderPercent() {
        var base = entries[entries.length - 1];                     // oldest month (December 2025)
        var end = entries.length > 1 ? entries[1] : entries[0];     // last month

        $("pctTitle").textContent = "Change from " + base.month + " to " + end.month;
        $("pct").innerHTML = FUELS.map(function (f) {
            var from = base.prices[f.id], to = end.prices[f.id];
            var diff = to - from;
            var pct = from > 0 ? diff / from * 100 : 0;
            var k = cls(diff);
            var pctText = (pct > 0 ? "+" : pct < 0 ? "-" : "") + Math.abs(pct).toFixed(1) + "%";
            return '<div class="row' + (f.id === fuel ? " on" : "") + '">' +
                '<div class="name">' + f.name + '<small>' + f3(from) + ' &rarr; ' + f3(to) + '</small></div>' +
                '<div class="val chg ' + k + '">' + fils(diff) + ' fils<small>per litre</small></div>' +
                '<div class="val chg ' + k + '">' + pctText + '<small>since ' + shortMonth(base.month) + '</small></div>' +
                '</div>';
        }).join("");
    }

    function start() {
        var sel = $("fuel");
        FUELS.forEach(function (f) {
            var o = document.createElement("option");
            o.value = f.id; o.textContent = f.name;
            sel.appendChild(o);
        });
        sel.value = fuel;
        sel.addEventListener("change", function () { fuel = sel.value; render(); });

        var n = "Prices in BHD per litre, set by the Fuel Pricing and Monitoring Committee. The list starts in " + entries[entries.length - 1].month + ". New rates took effect on 30 December 2025, so that month shows the old rates. The change is measured from December 2025 to last month.";
        if (entries[0].note) n += " " + entries[0].month + ": " + entries[0].note.charAt(0).toLowerCase() + entries[0].note.slice(1) + ".";
        $("note").textContent = n;
        render();
    }

    fetch("prices.json", { cache: "no-store" })
        .then(function (r) { return r.json(); })
        .then(load)
        .then(start)
        .catch(function () {
            $("note").textContent = "Could not load the prices. Check your connection and refresh.";
        });
})();
