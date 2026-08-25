// D3.js Bootstrap Demo for coffepowered.github.io
// Styled specifically for Dark Theme (#091a15 / #102620) with high contrast & crisp typography

(function () {
    function initBootstrapDemo() {
        const container = document.getElementById("bootstrap-d3-viz");
        if (!container) return;

        // Clear existing content
        container.innerHTML = "";

        // Main Wrapper Card
        const card = document.createElement("div");
        card.style.background = "#0c201a";
        card.style.border = "1px solid #1a3c32";
        card.style.borderRadius = "10px";
        card.style.padding = "16px";
        card.style.margin = "24px 0";
        card.style.boxShadow = "0 6px 20px rgba(0, 0, 0, 0.35)";
        card.style.fontFamily = 'ui-rounded, "SF Pro Rounded", "Segoe UI", system-ui, sans-serif';
        card.style.color = "#d3e7de";
        container.appendChild(card);

        // Header / Controls wrapper
        const controls = document.createElement("div");
        controls.style.display = "flex";
        controls.style.flexWrap = "wrap";
        controls.style.gap = "14px";
        controls.style.alignItems = "center";
        controls.style.justifyContent = "space-between";
        controls.style.marginBottom = "16px";
        controls.style.padding = "10px 14px";
        controls.style.background = "#122a23";
        controls.style.borderRadius = "8px";
        controls.style.border = "1px solid #1f4a3e";

        controls.innerHTML = `
            <div style="display: flex; flex-wrap: wrap; gap: 12px; align-items: center;">
                <div style="display: flex; align-items: center; gap: 6px;">
                    <label style="font-weight: 600; font-size: 13px; color: #a5cfbe;">Dataset:</label>
                    <select id="boot-dataset-select" style="background: #091a15; color: #f2faf6; border: 1px solid #1f4a3e; padding: 5px 10px; border-radius: 6px; font-size: 13px; font-weight: 500; cursor: pointer; outline: none;">
                        <option value="rainfall" selected>🌧️ Daily Rainfall (Skewed Gamma / Extremes)</option>
                        <option value="heights">📏 Child Heights (Symmetric Gaussian)</option>
                    </select>
                </div>
                <div style="display: flex; align-items: center; gap: 6px;">
                    <label style="font-weight: 600; font-size: 13px; color: #a5cfbe;">Statistic:</label>
                    <select id="boot-stat-select" style="background: #091a15; color: #f2faf6; border: 1px solid #1f4a3e; padding: 5px 10px; border-radius: 6px; font-size: 13px; font-weight: 500; cursor: pointer; outline: none;">
                        <option value="mean" selected>Mean (x̄)</option>
                        <option value="p90">90th Percentile (p90)</option>
                        <option value="median">Median</option>
                    </select>
                </div>
            </div>
            <button id="boot-resample-btn" style="background: #ff7222; color: #091a15; border: none; padding: 7px 16px; border-radius: 6px; cursor: pointer; font-weight: 700; font-size: 13px; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 2px 8px rgba(255, 114, 34, 0.4); transition: transform 0.1s ease;">
                <span>↻</span> Resample & Run Bootstrap
            </button>
        `;
        card.appendChild(controls);

        // SVG Chart container
        const chartWrapper = document.createElement("div");
        chartWrapper.id = "boot-chart-svg-container";
        chartWrapper.style.width = "100%";
        chartWrapper.style.overflowX = "auto";
        card.appendChild(chartWrapper);

        // Summary Info Box
        const summaryBox = document.createElement("div");
        summaryBox.id = "boot-summary-box";
        summaryBox.style.marginTop = "16px";
        summaryBox.style.padding = "14px 18px";
        summaryBox.style.background = "#122a23";
        summaryBox.style.borderLeft = "4px solid #ff7222";
        summaryBox.style.border = "1px solid #1f4a3e";
        summaryBox.style.borderLeftWidth = "4px";
        summaryBox.style.borderRadius = "8px";
        summaryBox.style.fontSize = "13.5px";
        summaryBox.style.lineHeight = "1.6";
        summaryBox.style.color = "#d3e7de";
        card.appendChild(summaryBox);

        // State
        let currentDataset = "rainfall";
        let currentStat = "mean";

        // Random Number Generators
        function randomGamma(shape, scale) {
            let d = shape - 1 / 3;
            let c = 1 / Math.sqrt(9 * d);
            while (true) {
                let z = randomNorm();
                let v = 1 + c * z;
                if (v <= 0) continue;
                v = v * v * v;
                let u = Math.random();
                if (u < 1 - 0.0331 * z * z * z * z) return d * v * scale;
                if (Math.log(u) < 0.5 * z * z + d * (1 - v + Math.log(v))) return d * v * scale;
            }
        }

        function randomNorm() {
            let u = 0, v = 0;
            while (u === 0) u = Math.random();
            while (v === 0) v = Math.random();
            return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
        }

        function generateData(type, n = 60) {
            let data = [];
            if (type === "rainfall") {
                for (let i = 0; i < n; i++) {
                    data.push(Math.max(0.2, randomGamma(1.4, 7.5)));
                }
            } else {
                for (let i = 0; i < n; i++) {
                    data.push(120 + randomNorm() * 8);
                }
            }
            return data;
        }

        // Statistical utilities
        function calcStat(arr, statType) {
            if (statType === "mean") {
                return d3.mean(arr);
            } else if (statType === "median") {
                return d3.median(arr);
            } else if (statType === "p90") {
                return d3.quantile(arr.slice().sort(d3.ascending), 0.90);
            }
            return d3.mean(arr);
        }

        // Fast bootstrap calculation in JS
        function runBootstrap(sample, statType, B = 4000) {
            const n = sample.length;
            const bootEstimates = new Float64Array(B);

            for (let b = 0; b < B; b++) {
                const resample = new Float64Array(n);
                for (let i = 0; i < n; i++) {
                    const idx = Math.floor(Math.random() * n);
                    resample[i] = sample[idx];
                }
                bootEstimates[b] = calcStat(resample, statType);
            }

            const sorted = Array.from(bootEstimates).sort(d3.ascending);
            const sampleStat = calcStat(sample, statType);

            // Percentile CI
            const percLow = d3.quantile(sorted, 0.025);
            const percHigh = d3.quantile(sorted, 0.975);

            // Basic / Empirical CI: [2*theta - q_0.975, 2*theta - q_0.025]
            const basicLow = 2 * sampleStat - percHigh;
            const basicHigh = 2 * sampleStat - percLow;

            // BCa calculation (bias correction + jackknife acceleration)
            const propLess = sorted.filter(v => v < sampleStat).length / B;
            const z0 = Math.sqrt(2) * erfinv(2 * Math.max(0.0001, Math.min(0.9999, propLess)) - 1);

            const jackknifeStats = new Float64Array(n);
            for (let i = 0; i < n; i++) {
                const jackSample = sample.filter((_, idx) => idx !== i);
                jackknifeStats[i] = calcStat(jackSample, statType);
            }
            const jackMean = d3.mean(jackknifeStats);
            let num = 0, den = 0;
            for (let i = 0; i < n; i++) {
                const diff = jackMean - jackknifeStats[i];
                num += diff * diff * diff;
                den += diff * diff;
            }
            const a = den > 0 ? num / (6 * Math.pow(den, 1.5)) : 0;

            const z_alpha = -1.95996;
            const z_1_alpha = 1.95996;
            const alpha1 = normCdf(z0 + (z0 + z_alpha) / (1 - a * (z0 + z_alpha)));
            const alpha2 = normCdf(z0 + (z0 + z_1_alpha) / (1 - a * (z0 + z_1_alpha)));

            const bcaLow = d3.quantile(sorted, Math.max(0.001, Math.min(0.999, alpha1)));
            const bcaHigh = d3.quantile(sorted, Math.max(0.001, Math.min(0.999, alpha2)));

            return {
                sampleStat,
                sortedEstimates: sorted,
                perc: [percLow, percHigh],
                basic: [basicLow, basicHigh],
                bca: [bcaLow, bcaHigh],
                z0,
                a
            };
        }

        function normCdf(x) {
            return 0.5 * (1 + erf(x / Math.SQRT2));
        }

        function erf(x) {
            const sign = x >= 0 ? 1 : -1;
            x = Math.abs(x);
            const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
            const t = 1.0 / (1.0 + p * x);
            const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
            return sign * y;
        }

        function erfinv(x) {
            const a = 0.147;
            const log1minusX2 = Math.log(1 - x * x);
            const term1 = 2 / (Math.PI * a) + log1minusX2 / 2;
            const innerSqrt = term1 * term1 - log1minusX2 / a;
            const sign = x < 0 ? -1 : 1;
            return sign * Math.sqrt(Math.sqrt(innerSqrt) - term1);
        }

        // Render complete D3 Visualization
        function updatePlot() {
            chartWrapper.innerHTML = "";

            const sample = generateData(currentDataset, 60);
            const result = runBootstrap(sample, currentStat, 4000);

            const width = 800;
            const height = 500;
            const margin = { top: 30, right: 30, bottom: 45, left: 55 };

            const svg = d3.select(chartWrapper)
                .append("svg")
                .attr("viewBox", `0 0 ${width} ${height}`)
                .attr("style", "width: 100%; height: auto; font-family: inherit;");

            const unit = currentDataset === "rainfall" ? "mm" : "cm";
            const statName = currentStat === "mean" ? "Mean" : (currentStat === "median" ? "Median" : "90th Percentile (p90)");

            // --- TOP PANEL: Original Sample Histogram ---
            const topHeight = 145;
            const topG = svg.append("g")
                .attr("transform", `translate(${margin.left}, ${margin.top})`);

            const topWidth = width - margin.left - margin.right;
            const topX = d3.scaleLinear()
                .domain([d3.min(sample) * 0.9, d3.max(sample) * 1.05])
                .range([0, topWidth]);

            const topBins = d3.bin()
                .domain(topX.domain())
                .thresholds(topX.ticks(22))(sample);

            const topY = d3.scaleLinear()
                .domain([0, d3.max(topBins, d => d.length)])
                .range([topHeight, 0]);

            // Top title
            topG.append("text")
                .attr("x", 0)
                .attr("y", -10)
                .attr("font-size", "14px")
                .attr("font-weight", "700")
                .attr("fill", "#f2faf6")
                .text(`1. Observed Sample (n = 60 ${currentDataset === "rainfall" ? "Daily Rainfall Records" : "Child Heights"})`);

            // Sample Bars
            topG.selectAll("rect")
                .data(topBins)
                .join("rect")
                .attr("x", d => topX(d.x0) + 1)
                .attr("width", d => Math.max(0, topX(d.x1) - topX(d.x0) - 1))
                .attr("y", d => topY(d.length))
                .attr("height", d => topHeight - topY(d.length))
                .attr("fill", currentDataset === "rainfall" ? "#38bdf8" : "#4ade80")
                .attr("opacity", 0.8)
                .attr("rx", 2);

            // Rug plot (individual points on bottom axis)
            topG.selectAll("line.rug")
                .data(sample)
                .join("line")
                .attr("class", "rug")
                .attr("x1", d => topX(d))
                .attr("x2", d => topX(d))
                .attr("y1", topHeight)
                .attr("y2", topHeight + 7)
                .attr("stroke", "#ff9455")
                .attr("stroke-width", 1.5);

            // X Axis Top
            const topXAxis = topG.append("g")
                .attr("transform", `translate(0, ${topHeight})`)
                .call(d3.axisBottom(topX).ticks(8).tickFormat(d => `${d} ${unit}`));

            topXAxis.selectAll("text").attr("fill", "#a5cfbe").attr("font-size", "11px");
            topXAxis.selectAll("line").attr("stroke", "#2d5a4c");
            topXAxis.select(".domain").attr("stroke", "#2d5a4c");

            // Y Axis Top
            const topYAxis = topG.append("g")
                .call(d3.axisLeft(topY).ticks(4));

            topYAxis.selectAll("text").attr("fill", "#a5cfbe").attr("font-size", "11px");
            topYAxis.selectAll("line").attr("stroke", "#2d5a4c");
            topYAxis.select(".domain").attr("stroke", "#2d5a4c");

            // --- BOTTOM PANEL: Bootstrap Distribution & CI Comparison ---
            const botTop = topHeight + 65;
            const botHeight = 145;
            const botG = svg.append("g")
                .attr("transform", `translate(${margin.left}, ${botTop})`);

            const allEsts = result.sortedEstimates;
            const minX = Math.min(d3.min(allEsts), result.basic[0], result.bca[0]);
            const maxX = Math.max(d3.max(allEsts), result.basic[1], result.bca[1]);

            const botX = d3.scaleLinear()
                .domain([minX * 0.95, maxX * 1.05])
                .range([0, topWidth]);

            const botBins = d3.bin()
                .domain(botX.domain())
                .thresholds(botX.ticks(35))(allEsts);

            const botY = d3.scaleLinear()
                .domain([0, d3.max(botBins, d => d.length)])
                .range([botHeight, 0]);

            // Bottom title
            botG.append("text")
                .attr("x", 0)
                .attr("y", -10)
                .attr("font-size", "14px")
                .attr("font-weight", "700")
                .attr("fill", "#f2faf6")
                .text(`2. Bootstrap Resample Distribution of ${statName} (B = 4,000 resamples)`);

            // Bootstrap distribution histogram
            botG.selectAll("rect.boot-bar")
                .data(botBins)
                .join("rect")
                .attr("class", "boot-bar")
                .attr("x", d => botX(d.x0) + 1)
                .attr("width", d => Math.max(0, botX(d.x1) - botX(d.x0) - 1))
                .attr("y", d => botY(d.length))
                .attr("height", d => botHeight - botY(d.length))
                .attr("fill", "#4b7365")
                .attr("opacity", 0.6)
                .attr("rx", 2);

            // Point estimate vertical line
            botG.append("line")
                .attr("x1", botX(result.sampleStat))
                .attr("x2", botX(result.sampleStat))
                .attr("y1", 0)
                .attr("y2", botHeight + 80)
                .attr("stroke", "#ff7222")
                .attr("stroke-width", 2)
                .attr("stroke-dasharray", "4,3");

            botG.append("text")
                .attr("x", botX(result.sampleStat) + 6)
                .attr("y", 15)
                .attr("font-size", "12px")
                .attr("font-weight", "700")
                .attr("fill", "#ff9455")
                .text(`Sample ${statName}: ${result.sampleStat.toFixed(2)} ${unit}`);

            // Bottom X Axis
            const botXAxis = botG.append("g")
                .attr("transform", `translate(0, ${botHeight})`)
                .call(d3.axisBottom(botX).ticks(8).tickFormat(d => `${d.toFixed(1)} ${unit}`));

            botXAxis.selectAll("text").attr("fill", "#a5cfbe").attr("font-size", "11px");
            botXAxis.selectAll("line").attr("stroke", "#2d5a4c");
            botXAxis.select(".domain").attr("stroke", "#2d5a4c");

            // --- CI INTERVAL BARS ---
            const ciYOffset = botHeight + 30;
            const ciSpacing = 18;

            const ciMethods = [
                { name: "Naive Percentile CI", range: result.perc, color: "#f87171" },
                { name: "Basic (Empirical) CI", range: result.basic, color: "#38bdf8" },
                { name: "BCa (Bias-Corrected) CI", range: result.bca, color: "#4ade80" }
            ];

            ciMethods.forEach((m, idx) => {
                const yPos = ciYOffset + idx * ciSpacing;

                // Subtle guide track
                botG.append("line")
                    .attr("x1", 0)
                    .attr("x2", topWidth)
                    .attr("y1", yPos)
                    .attr("y2", yPos)
                    .attr("stroke", "#1a3c32")
                    .attr("stroke-width", 1);

                // CI Range Line
                botG.append("line")
                    .attr("x1", botX(m.range[0]))
                    .attr("x2", botX(m.range[1]))
                    .attr("y1", yPos)
                    .attr("y2", yPos)
                    .attr("stroke", m.color)
                    .attr("stroke-width", 5)
                    .attr("stroke-linecap", "round");

                // End caps
                botG.append("circle").attr("cx", botX(m.range[0])).attr("cy", yPos).attr("r", 4).attr("fill", m.color);
                botG.append("circle").attr("cx", botX(m.range[1])).attr("cy", yPos).attr("r", 4).attr("fill", m.color);

                // Label on the left
                botG.append("text")
                    .attr("x", 4)
                    .attr("y", yPos - 5)
                    .attr("font-size", "11.5px")
                    .attr("font-weight", "700")
                    .attr("fill", m.color)
                    .text(`${m.name}: [${m.range[0].toFixed(2)}, ${m.range[1].toFixed(2)}] ${unit}`);
            });

            // Summary text in the box below
            const isSkewed = currentDataset === "rainfall";
            summaryBox.innerHTML = `
                <div style="font-weight: 700; font-size: 14.5px; margin-bottom: 6px; color: #f2faf6;">
                    ${isSkewed ? "⚠️ Asymmetric / Real-Life Data Takeaway:" : "✅ Symmetric Data Takeaway:"}
                </div>
                ${isSkewed ? `
                    On skewed distributions (like <strong>daily precipitation</strong> with rare extreme storms), the distribution of bootstrap estimates is skewed to the right.
                    <br><span style="color: #f87171; font-weight: 600;">• Naive Percentile CI (Red):</span> Blindly tracks the long right tail of the bootstrap distribution, placing too much interval width on the right and underestimating the lower bound.
                    <br><span style="color: #38bdf8; font-weight: 600;">• Basic / Empirical CI (Blue):</span> Correctly inverts the error distribution, pulling the interval leftward to compensate for positive skewness.
                    <br><span style="color: #4ade80; font-weight: 600;">• BCa CI (Green):</span> Accounts for both median bias and skewness acceleration ($a = ${result.a.toFixed(3)}$), producing the most accurate coverage in practice!
                ` : `
                    When the underlying population is symmetric (like Gaussian heights), the bootstrap distribution is symmetric and centered on the sample estimate.
                    <br>All three methods (<span style="color: #f87171; font-weight: 600;">Percentile</span>, <span style="color: #38bdf8; font-weight: 600;">Basic</span>, and <span style="color: #4ade80; font-weight: 600;">BCa</span>) produce virtually identical 95% confidence intervals!
                `}
            `;
        }

        // Event listeners
        const datasetSelect = document.getElementById("boot-dataset-select");
        const statSelect = document.getElementById("boot-stat-select");
        const resampleBtn = document.getElementById("boot-resample-btn");

        if (datasetSelect) {
            datasetSelect.addEventListener("change", (e) => {
                currentDataset = e.target.value;
                updatePlot();
            });
        }

        if (statSelect) {
            statSelect.addEventListener("change", (e) => {
                currentStat = e.target.value;
                updatePlot();
            });
        }

        if (resampleBtn) {
            resampleBtn.addEventListener("click", () => {
                updatePlot();
            });
        }

        // Initial render
        updatePlot();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initBootstrapDemo);
    } else {
        initBootstrapDemo();
    }
})();
