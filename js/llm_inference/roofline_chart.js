// D3.js Interactive LLM Inference & Energy Roofline Visualization
// Design inspired by Mike Bostock, Edward Tufte, Enrico Bertini, Lazaro Gamio & Nadja Popovich (NYT Graphics)
// Features:
// - Extended Quantization Palette: Q8, Q6, Q5, Q4, Q3, Q2 (ds4), Q1 (1.58-bit BitNet)
// - Dynamic Context Slider (1k -> 1M) with quick presets
// - Interactive 5-Band User Speed Filter (Clickable Badges to show/hide curve portions)
// - Faint structural ghost line underneath + crisp colored illuminated active segments
// - Bisector crosshair tooltip tracking all systems
// - Direct line labeling with responsive layout

(function () {
    function initRooflineChart() {
        const container = document.getElementById("llm-roofline-viz");
        if (!container) return;

        // Clear container
        container.innerHTML = "";

        // Main Wrapper Card
        const card = document.createElement("div");
        card.style.background = "#0c201a";
        card.style.border = "1px solid #1a3c32";
        card.style.borderRadius = "12px";
        card.style.padding = "22px 24px";
        card.style.margin = "28px 0";
        card.style.boxShadow = "0 8px 32px rgba(0, 0, 0, 0.45)";
        card.style.fontFamily = 'ui-rounded, "SF Pro Rounded", "Segoe UI", system-ui, sans-serif';
        card.style.color = "#d3e7de";
        container.appendChild(card);

        // Header Title & Subtitle
        const header = document.createElement("div");
        header.style.marginBottom = "16px";
        header.innerHTML = `
            <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 10px; margin-bottom: 6px;">
                <h3 style="margin: 0; font-size: 1.35rem; color: #f2faf6; font-weight: 700; letter-spacing: -0.02em;">
                    Costo Energetico (kWh / MTok) vs Batch Size
                </h3>
                <span id="model-spec-tag" style="font-size: 0.85rem; color: #79a595; font-style: italic;">
                    DeepSeek v4 Flash (335B MoE, 64 esperti top-8)
                </span>
            </div>
            <p style="margin: 0; font-size: 0.88rem; color: #a5cfbe; line-height: 1.5; max-width: 920px;">
                Esplora lo spettro completo di quantizzazione da <strong style="color: #f2faf6;">Q8 a Q1 (BitNet/ds4)</strong> e varia il <strong style="color: #f2faf6;">contesto (1k–1M)</strong> per visualizzare in tempo reale l'efficienza energetica e l'anticipazione/eliminazione del <em>Capacity Cliff</em>.
            </p>
        `;
        card.appendChild(header);

        // -------------------------------------------------------------
        // Controls Row: Extended Quantization Selector & Context Slider
        // -------------------------------------------------------------
        const controlsRow = document.createElement("div");
        controlsRow.style.display = "flex";
        controlsRow.style.flexDirection = "column";
        controlsRow.style.gap = "10px";
        controlsRow.style.padding = "14px 16px";
        controlsRow.style.background = "#122a23";
        controlsRow.style.borderRadius = "8px";
        controlsRow.style.border = "1px solid #1f4a3e";
        controlsRow.style.marginBottom = "14px";
        card.appendChild(controlsRow);

        // Row 1: Quantization Selector Buttons (Q8, Q6, Q5, Q4, Q3, Q2, Q1)
        const quantRow = document.createElement("div");
        quantRow.style.display = "flex";
        quantRow.style.flexWrap = "wrap";
        quantRow.style.alignItems = "center";
        quantRow.style.justifyContent = "space-between";
        quantRow.style.gap = "10px";
        controlsRow.appendChild(quantRow);

        const quantOptions = [
            { id: "q8", label: "Q8", fullLabel: "Q8 (8-bit)", bpp: 1.0, m_tot: 335.0, m_act: 35.0, desc: "FP8 / Fedeltà analitica originale (335 GB)" },
            { id: "q6", label: "Q6", fullLabel: "Q6 (6-bit)", bpp: 0.75, m_tot: 251.25, m_act: 26.25, desc: "Ottimo trade-off qualità/RAM (251 GB)" },
            { id: "q5", label: "Q5", fullLabel: "Q5 (5-bit)", bpp: 0.625, m_tot: 209.38, m_act: 21.88, desc: "Riduzione memoria 37.5% (209 GB)" },
            { id: "q4", label: "Q4", fullLabel: "Q4 (4-bit)", bpp: 0.50, m_tot: 167.5, m_act: 17.5, desc: "INT4 standard / Dimezza i pesi (168 GB)" },
            { id: "q3", label: "Q3", fullLabel: "Q3 (3-bit)", bpp: 0.375, m_tot: 125.62, m_act: 13.12, desc: "Q3_K / IQ3 (126 GB)" },
            { id: "q2", label: "Q2", fullLabel: "Q2 (2-bit / ds4)", bpp: 0.25, m_tot: 83.75, m_act: 8.75, desc: "ds4 / IQ2_XXS asimmetrico antirez (84 GB)" },
            { id: "q1", label: "Q1", fullLabel: "Q1 (1.58b / BitNet)", bpp: 0.18, m_tot: 60.3, m_act: 6.3, desc: "BitNet 1.58-bit / 1-bit estremo (60 GB)" }
        ];

        let currentQuantIdx = 0; // Default Q8

        quantRow.innerHTML = `
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <label style="font-weight: 700; font-size: 0.85rem; color: #f2faf6; white-space: nowrap;">
                    Quantizzazione:
                </label>
                <div id="quant-btn-group" style="display: flex; gap: 5px; flex-wrap: wrap;"></div>
            </div>
            <div id="quant-info-badge" style="font-size: 0.80rem; color: #38bdf8; background: rgba(56,189,248,0.15); border: 1px solid #0284c7; padding: 3px 10px; border-radius: 6px; font-weight: 600;">
                Pesi modello: 335.0 GB (Attivi: 35.0 GB)
            </div>
        `;

        const quantGroup = quantRow.querySelector("#quant-btn-group");
        quantOptions.forEach((q, idx) => {
            const btn = document.createElement("button");
            btn.textContent = q.label;
            btn.title = `${q.fullLabel} - ${q.desc}`;
            btn.style.padding = "4px 9px";
            btn.style.borderRadius = "5px";
            btn.style.fontSize = "0.78rem";
            btn.style.fontWeight = "700";
            btn.style.cursor = "pointer";
            btn.style.transition = "all 0.15s ease";

            function updateQuantBtnStyle() {
                const isActive = (idx === currentQuantIdx);
                btn.style.background = isActive ? "#ff7222" : "#091a15";
                btn.style.color = isActive ? "#091a15" : "#a5cfbe";
                btn.style.border = `1px solid ${isActive ? "#ff7222" : "#1f4a3e"}`;
            }

            updateQuantBtnStyle();

            btn.addEventListener("click", () => {
                currentQuantIdx = idx;
                quantGroup.querySelectorAll("button").forEach((b, i) => {
                    const active = (i === currentQuantIdx);
                    b.style.background = active ? "#ff7222" : "#091a15";
                    b.style.color = active ? "#091a15" : "#a5cfbe";
                    b.style.border = `1px solid ${active ? "#ff7222" : "#1f4a3e"}`;
                });
                const cur = quantOptions[currentQuantIdx];
                quantRow.querySelector("#quant-info-badge").textContent = `${cur.fullLabel}: ${cur.m_tot.toFixed(1)} GB (Attivi: ${cur.m_act.toFixed(1)} GB)`;
                renderChart();
            });

            quantGroup.appendChild(btn);
        });

        // Row 2: Context Slider
        const sliderRow = document.createElement("div");
        sliderRow.style.display = "flex";
        sliderRow.style.flexWrap = "wrap";
        sliderRow.style.alignItems = "center";
        sliderRow.style.justifyContent = "space-between";
        sliderRow.style.gap = "12px";
        sliderRow.style.borderTop = "1px solid #1a3c32";
        sliderRow.style.paddingTop = "10px";
        controlsRow.appendChild(sliderRow);

        const contextSteps = [
            { label: "1k", val: 1000 },
            { label: "4k", val: 4000 },
            { label: "8k", val: 8000 },
            { label: "16k", val: 16000 },
            { label: "32k", val: 32000 },
            { label: "64k", val: 64000 },
            { label: "100k", val: 100000 },
            { label: "128k", val: 128000 },
            { label: "256k", val: 256000 },
            { label: "512k", val: 512000 },
            { label: "1M", val: 1000000 }
        ];

        let currentContextIdx = 6; // default 100k

        sliderRow.innerHTML = `
            <div style="display: flex; align-items: center; gap: 12px; flex-grow: 1; max-width: 580px;">
                <label style="font-weight: 700; font-size: 0.85rem; color: #f2faf6; white-space: nowrap;">
                    Contesto per richiesta:
                </label>
                <input type="range" id="context-slider" min="0" max="${contextSteps.length - 1}" step="1" value="${currentContextIdx}" style="width: 100%; accent-color: #ff7222; cursor: pointer;">
            </div>
            <div style="display: flex; align-items: center; gap: 10px;">
                <span id="context-display-badge" style="background: rgba(255, 114, 34, 0.18); border: 1px solid #ff7222; color: #ff9455; padding: 3px 10px; border-radius: 6px; font-weight: 700; font-size: 0.82rem;">
                    100k tokens (KV = 3.46 GB/seq)
                </span>
                <div id="quick-preset-btns" style="display: flex; gap: 4px;"></div>
            </div>
        `;

        const presetContainer = sliderRow.querySelector("#quick-preset-btns");
        const presets = [
            { label: "8k", idx: 2 },
            { label: "32k", idx: 4 },
            { label: "100k", idx: 6 },
            { label: "256k", idx: 8 },
            { label: "1M", idx: 10 }
        ];

        presets.forEach(pr => {
            const btn = document.createElement("button");
            btn.textContent = pr.label;
            btn.style.background = (pr.idx === currentContextIdx) ? "#ff7222" : "#091a15";
            btn.style.color = (pr.idx === currentContextIdx) ? "#091a15" : "#a5cfbe";
            btn.style.border = "1px solid #1f4a3e";
            btn.style.padding = "3px 8px";
            btn.style.borderRadius = "4px";
            btn.style.fontSize = "0.74rem";
            btn.style.fontWeight = "700";
            btn.style.cursor = "pointer";
            btn.style.transition = "all 0.1s ease";

            btn.addEventListener("click", () => {
                currentContextIdx = pr.idx;
                document.getElementById("context-slider").value = currentContextIdx;
                updateContextUI();
                renderChart();
            });

            presetContainer.appendChild(btn);
        });

        // -------------------------------------------------------------
        // Speed Bands Filter State (Clickable Toggles)
        // -------------------------------------------------------------
        const speedBands = [
            { id: "lt5", label: "< 5 tok/s", color: "#ef4444", textCol: "#f87171", bgCol: "rgba(239,68,68,0.25)", min: 0, max: 5.0, active: true },
            { id: "b5to20", label: "5 - 20", color: "#f97316", textCol: "#fb923c", bgCol: "rgba(249,115,22,0.25)", min: 5.0, max: 20.0, active: true },
            { id: "b20to40", label: "20 - 40", color: "#eab308", textCol: "#fde047", bgCol: "rgba(234,179,8,0.25)", min: 20.0, max: 40.0, active: true },
            { id: "b40to60", label: "40 - 60", color: "#84cc16", textCol: "#a3e635", bgCol: "rgba(132,204,22,0.25)", min: 40.0, max: 60.0, active: true },
            { id: "gt60", label: "60+ tok/s", color: "#10b981", textCol: "#34d399", bgCol: "rgba(16,185,129,0.25)", min: 60.0, max: 99999, active: true }
        ];

        function getBandInfo(userTps) {
            for (let b of speedBands) {
                if (userTps >= b.min && userTps < b.max) return b;
            }
            return speedBands[speedBands.length - 1];
        }

        // Toolbar 2: System Toggles & 5 Interactive Speed Band Toggles
        const toolbar = document.createElement("div");
        toolbar.style.display = "flex";
        toolbar.style.flexWrap = "wrap";
        toolbar.style.gap = "14px";
        toolbar.style.alignItems = "center";
        toolbar.style.justifyContent = "space-between";
        toolbar.style.padding = "10px 16px";
        toolbar.style.background = "#102620";
        toolbar.style.borderRadius = "8px";
        toolbar.style.border = "1px solid #1a3c32";
        toolbar.style.marginBottom = "18px";
        card.appendChild(toolbar);

        // Left: System Toggles
        const togglesWrapper = document.createElement("div");
        togglesWrapper.style.display = "flex";
        togglesWrapper.style.flexWrap = "wrap";
        togglesWrapper.style.gap = "8px";
        togglesWrapper.style.alignItems = "center";
        toolbar.appendChild(togglesWrapper);

        // Right: 5 Interactive Speed Bands Buttons
        const legendWrapper = document.createElement("div");
        legendWrapper.style.display = "flex";
        legendWrapper.style.alignItems = "center";
        legendWrapper.style.gap = "6px";
        legendWrapper.style.flexWrap = "wrap";
        legendWrapper.style.fontSize = "0.78rem";
        toolbar.appendChild(legendWrapper);

        const legendLabel = document.createElement("span");
        legendLabel.style.color = "#a5cfbe";
        legendLabel.style.fontWeight = "600";
        legendLabel.style.marginRight = "4px";
        legendLabel.textContent = "Filtra velocità:";
        legendWrapper.appendChild(legendLabel);

        speedBands.forEach(band => {
            const bBtn = document.createElement("button");
            bBtn.id = `band-toggle-${band.id}`;
            bBtn.textContent = band.label;
            bBtn.style.padding = "3px 8px";
            bBtn.style.borderRadius = "5px";
            bBtn.style.fontSize = "0.76rem";
            bBtn.style.fontWeight = "700";
            bBtn.style.cursor = "pointer";
            bBtn.style.transition = "all 0.15s ease";
            bBtn.style.userSelect = "none";

            function updateBtnStyle() {
                if (band.active) {
                    bBtn.style.background = band.bgCol;
                    bBtn.style.color = band.textCol;
                    bBtn.style.border = `1px solid ${band.color}`;
                    bBtn.style.opacity = "1.0";
                    bBtn.style.textDecoration = "none";
                } else {
                    bBtn.style.background = "#0c201a";
                    bBtn.style.color = "#5a7e72";
                    bBtn.style.border = "1px solid #1a3c32";
                    bBtn.style.opacity = "0.6";
                    bBtn.style.textDecoration = "line-through";
                }
            }

            updateBtnStyle();

            bBtn.addEventListener("click", () => {
                band.active = !band.active;
                updateBtnStyle();
                renderChart();
            });

            legendWrapper.appendChild(bBtn);
        });

        const resetBandsBtn = document.createElement("button");
        resetBandsBtn.textContent = "Tutti";
        resetBandsBtn.style.background = "transparent";
        resetBandsBtn.style.color = "#79a595";
        resetBandsBtn.style.border = "1px dashed #1f4a3e";
        resetBandsBtn.style.padding = "2px 6px";
        resetBandsBtn.style.borderRadius = "4px";
        resetBandsBtn.style.fontSize = "0.72rem";
        resetBandsBtn.style.fontWeight = "600";
        resetBandsBtn.style.cursor = "pointer";
        resetBandsBtn.style.marginLeft = "4px";
        resetBandsBtn.title = "Riattiva tutte le fasce di velocità";
        resetBandsBtn.addEventListener("click", () => {
            speedBands.forEach(b => b.active = true);
            speedBands.forEach(b => {
                const el = document.getElementById(`band-toggle-${b.id}`);
                if (el) {
                    el.style.background = b.bgCol;
                    el.style.color = b.textCol;
                    el.style.border = `1px solid ${b.color}`;
                    el.style.opacity = "1.0";
                    el.style.textDecoration = "none";
                }
            });
            renderChart();
        });
        legendWrapper.appendChild(resetBandsBtn);

        // SVG Chart Container
        const chartWrapper = document.createElement("div");
        chartWrapper.id = "roofline-svg-container";
        chartWrapper.style.position = "relative";
        chartWrapper.style.width = "100%";
        chartWrapper.style.overflowX = "visible";
        card.appendChild(chartWrapper);

        // Floating Interactive Tooltip Card
        const tooltip = document.createElement("div");
        tooltip.id = "roofline-tooltip";
        tooltip.style.position = "absolute";
        tooltip.style.display = "none";
        tooltip.style.pointerEvents = "none";
        tooltip.style.background = "rgba(10, 28, 22, 0.96)";
        tooltip.style.backdropFilter = "blur(10px)";
        tooltip.style.border = "1px solid #1f4a3e";
        tooltip.style.borderRadius = "8px";
        tooltip.style.padding = "12px 16px";
        tooltip.style.fontSize = "0.84rem";
        tooltip.style.lineHeight = "1.5";
        tooltip.style.boxShadow = "0 8px 28px rgba(0,0,0,0.6)";
        tooltip.style.zIndex = "100";
        tooltip.style.minWidth = "260px";
        chartWrapper.appendChild(tooltip);

        // Systems Specifications
        const systems = [
            {
                id: "theoretical",
                name: "Teorica (Max)",
                desc: "VRAM illimitata @ 17 TB/s, 2600W",
                vram_gb: 99999.0,
                bw_gb: 17000.0,
                bw_io_gb: 900.0,
                power_w: 2600.0,
                visible: true,
                dash: "4,4",
                width: 2.2,
                colorBase: "#c084fc",
                isTheoretical: true
            },
            {
                id: "gb300",
                name: "NVIDIA GB300",
                desc: "576 GB HBM3e @ 17 TB/s, Grace NVLink 900 GB/s, 2600W",
                vram_gb: 576.0,
                bw_gb: 17000.0,
                bw_io_gb: 900.0,
                power_w: 2600.0,
                visible: true,
                dash: "none",
                width: 3.2,
                colorBase: "#38bdf8",
                isTheoretical: false
            },
            {
                id: "gb200",
                name: "NVIDIA GB200",
                desc: "384 GB HBM3e @ 16 TB/s, Grace NVLink 900 GB/s, 2400W",
                vram_gb: 384.0,
                bw_gb: 16000.0,
                bw_io_gb: 900.0,
                power_w: 2400.0,
                visible: true,
                dash: "none",
                width: 3.2,
                colorBase: "#34d399",
                isTheoretical: false
            },
            {
                id: "m5ultra",
                name: "Apple M5 Ultra",
                desc: "512 GB Unified @ 1.2 TB/s, SSD Swap 7 GB/s, 250W",
                vram_gb: 512.0,
                bw_gb: 1200.0,
                bw_io_gb: 7.0,
                power_w: 250.0,
                visible: true,
                dash: "none",
                width: 3.2,
                colorBase: "#fbbf24",
                isTheoretical: false
            }
        ];

        // Setup Toggle Buttons
        systems.forEach(sys => {
            const btn = document.createElement("button");
            btn.id = `toggle-${sys.id}`;
            btn.style.background = sys.visible ? "#1a3c32" : "#091a15";
            btn.style.color = sys.visible ? "#f2faf6" : "#79a595";
            btn.style.border = `1px solid ${sys.visible ? "#ff7222" : "#1a3c32"}`;
            btn.style.padding = "6px 12px";
            btn.style.borderRadius = "6px";
            btn.style.fontSize = "0.80rem";
            btn.style.fontWeight = "600";
            btn.style.cursor = "pointer";
            btn.style.display = "inline-flex";
            btn.style.alignItems = "center";
            btn.style.gap = "6px";
            btn.style.transition = "all 0.15s ease";

            const indicator = document.createElement("span");
            indicator.style.display = "inline-block";
            indicator.style.width = "9px";
            indicator.style.height = "9px";
            indicator.style.borderRadius = "50%";
            indicator.style.background = sys.colorBase;
            btn.appendChild(indicator);

            const label = document.createElement("span");
            label.textContent = sys.name;
            btn.appendChild(label);

            btn.addEventListener("click", () => {
                sys.visible = !sys.visible;
                btn.style.background = sys.visible ? "#1a3c32" : "#091a15";
                btn.style.color = sys.visible ? "#f2faf6" : "#79a595";
                btn.style.border = `1px solid ${sys.visible ? "#ff7222" : "#1a3c32"}`;
                renderChart();
            });

            togglesWrapper.appendChild(btn);
        });

        function updateContextUI() {
            const step = contextSteps[currentContextIdx];
            const kvSeqGb = (step.val * 3.456e-5).toFixed(2);
            document.getElementById("context-display-badge").textContent = `${step.label} tokens (KV = ${kvSeqGb} GB/seq)`;

            const btns = presetContainer.querySelectorAll("button");
            presets.forEach((pr, i) => {
                if (btns[i]) {
                    const isActive = (pr.idx === currentContextIdx);
                    btns[i].style.background = isActive ? "#ff7222" : "#091a15";
                    btns[i].style.color = isActive ? "#091a15" : "#a5cfbe";
                }
            });
        }

        document.getElementById("context-slider").addEventListener("input", (e) => {
            currentContextIdx = +e.target.value;
            updateContextUI();
            renderChart();
        });

        // Mathematical Computation Function
        function computeCurve(sys, contextTokens, quant) {
            const M_total = quant.m_tot;
            const M_active = quant.m_act;
            const kv_token = 3.456e-5; // GB/tok (MLA FP8: 34.56 KB)
            const KV_seq = contextTokens * kv_token;

            const pts = [];
            for (let b = 1; b <= 100; b++) {
                const frac = 1.0 - Math.pow(1.0 - 8.0 / 64.0, b);
                const M_w = M_active + (M_total - M_active) * frac;
                const KV_tot = b * KV_seq;
                const tot_mem = M_total + KV_tot;

                let t_step;
                const isSpill = tot_mem > sys.vram_gb && !sys.isTheoretical;

                if (!isSpill) {
                    t_step = (M_w + KV_tot) / sys.bw_gb;
                } else {
                    const spill = tot_mem - sys.vram_gb;
                    t_step = (sys.vram_gb / sys.bw_gb) + (spill / sys.bw_io_gb);
                }

                const tps = b / t_step;
                const user_tps = tps / b;
                const kwh_per_mtok = sys.power_w / (3.6 * tps);
                const joules_per_tok = sys.power_w / tps;

                pts.push({
                    b,
                    kwh: kwh_per_mtok,
                    tps,
                    user_tps,
                    joules: joules_per_tok,
                    isSpill,
                    tot_mem,
                    bandInfo: getBandInfo(user_tps),
                    sys
                });
            }
            return pts;
        }

        // -------------------------------------------------------------
        // D3 Render Engine
        // -------------------------------------------------------------
        function renderChart() {
            chartWrapper.innerHTML = "";
            chartWrapper.appendChild(tooltip);

            const contextVal = contextSteps[currentContextIdx].val;
            const quantVal = quantOptions[currentQuantIdx];

            const containerWidth = chartWrapper.clientWidth || 800;
            const margin = { top: 40, right: 175, bottom: 55, left: 75 };
            const width = containerWidth - margin.left - margin.right;
            const height = Math.min(480, Math.max(340, containerWidth * 0.50));

            const svg = d3.select(chartWrapper)
                .append("svg")
                .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
                .attr("width", "100%")
                .attr("height", "100%")
                .style("overflow", "visible");

            const defs = svg.append("defs");

            const filter = defs.append("filter")
                .attr("id", "subtle-glow")
                .attr("x", "-20%")
                .attr("y", "-20%")
                .attr("width", "140%")
                .attr("height", "140%");
            filter.append("feGaussianBlur").attr("stdDeviation", "1.6").attr("result", "blur");
            filter.append("feMerge").selectAll("feMergeNode")
                .data(["blur", "SourceGraphic"])
                .enter().append("feMergeNode").attr("in", d => d);

            const g = svg.append("g")
                .attr("transform", `translate(${margin.left},${margin.top})`);

            const datasets = systems.filter(s => s.visible).map(s => {
                return {
                    sys: s,
                    points: computeCurve(s, contextVal, quantVal)
                };
            });

            // Scales
            const xScale = d3.scaleLinear()
                .domain([1, 100])
                .range([0, width]);

            const yScale = d3.scaleLinear()
                .domain([0, 4.5])
                .range([height, 0]);

            // Gridlines
            g.append("g")
                .attr("class", "grid-y")
                .call(d3.axisLeft(yScale)
                    .tickSize(-width)
                    .tickFormat("")
                    .ticks(9)
                )
                .selectAll("line")
                .attr("stroke", "#14322a")
                .attr("stroke-dasharray", "2,3");

            g.append("g")
                .attr("class", "grid-x")
                .attr("transform", `translate(0,${height})`)
                .call(d3.axisBottom(xScale)
                    .tickSize(-height)
                    .tickFormat("")
                    .tickValues([1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100])
                )
                .selectAll("line")
                .attr("stroke", "#14322a")
                .attr("stroke-dasharray", "2,3");

            // Axes
            const xAxis = d3.axisBottom(xScale)
                .tickValues([1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100])
                .tickFormat(d => d === 1 ? "1" : `${d}`);

            const yAxis = d3.axisLeft(yScale)
                .ticks(9)
                .tickFormat(d => `${d.toFixed(1)}`);

            const gX = g.append("g")
                .attr("transform", `translate(0,${height})`)
                .call(xAxis);
            gX.select(".domain").attr("stroke", "#1f4a3e").attr("stroke-width", 1.2);
            gX.selectAll(".tick line").attr("stroke", "#1f4a3e");
            gX.selectAll(".tick text")
                .attr("fill", "#d3e7de")
                .style("font-size", "0.82rem")
                .style("font-weight", "600")
                .attr("dy", "10px");

            const gY = g.append("g")
                .call(yAxis);
            gY.select(".domain").attr("stroke", "#1f4a3e").attr("stroke-width", 1.2);
            gY.selectAll(".tick line").attr("stroke", "#1f4a3e");
            gY.selectAll(".tick text")
                .attr("fill", "#d3e7de")
                .style("font-size", "0.82rem")
                .style("font-weight", "600")
                .attr("dx", "-6px");

            // Axis Titles
            g.append("text")
                .attr("x", width / 2)
                .attr("y", height + 44)
                .attr("text-anchor", "middle")
                .attr("fill", "#f2faf6")
                .style("font-size", "0.88rem")
                .style("font-weight", "700")
                .style("letter-spacing", "0.01em")
                .text("Batch Size (Numero di richieste simultanee in parallelo) →");

            g.append("text")
                .attr("x", 0)
                .attr("y", -20)
                .attr("text-anchor", "start")
                .attr("fill", "#f2faf6")
                .style("font-size", "0.90rem")
                .style("font-weight", "700")
                .style("letter-spacing", "0.01em")
                .text("↑ Consumo Energetico (kWh per 1 MToken)");

            g.append("text")
                .attr("x", 0)
                .attr("y", -6)
                .attr("text-anchor", "start")
                .attr("fill", "#79a595")
                .style("font-size", "0.74rem")
                .style("font-style", "italic")
                .text(`Quantizzazione: ${quantVal.fullLabel} (${quantVal.m_tot.toFixed(1)} GB) | Contesto: ${contextSteps[currentContextIdx].label} | In basso = Più efficiente`);

            const ghostLineGen = d3.line()
                .x(d => xScale(d.b))
                .y(d => yScale(Math.min(4.5, d.kwh)))
                .curve(d3.curveMonotoneX);

            // Render Curves with Interactive Speed-Band Filter
            datasets.forEach(ds => {
                const pts = ds.points;
                const gLine = g.append("g").attr("class", `line-group-${ds.sys.id}`);

                // Faint Ghost Underlying Track
                gLine.append("path")
                    .datum(pts)
                    .attr("fill", "none")
                    .attr("stroke", "#14322a")
                    .attr("stroke-width", 1.4)
                    .attr("stroke-dasharray", "2,2")
                    .attr("d", ghostLineGen);

                // Active Speed Segments
                for (let i = 0; i < pts.length - 1; i++) {
                    const p1 = pts[i];
                    const p2 = pts[i + 1];

                    if (!p1.bandInfo.active) continue;

                    const y1Clamped = Math.min(4.5, p1.kwh);
                    const y2Clamped = Math.min(4.5, p2.kwh);

                    const segColor = p1.bandInfo.color;

                    gLine.append("line")
                        .attr("x1", xScale(p1.b))
                        .attr("y1", yScale(y1Clamped))
                        .attr("x2", xScale(p2.b))
                        .attr("y2", yScale(y2Clamped))
                        .attr("stroke", segColor)
                        .attr("stroke-width", ds.sys.width)
                        .attr("stroke-dasharray", ds.sys.dash)
                        .attr("stroke-linecap", "round")
                        .style("filter", "url(#subtle-glow)");
                }

                // Direct Line Label
                const lastPt = pts[pts.length - 1];
                let yPos = yScale(Math.min(4.4, lastPt.kwh));

                if (ds.sys.id === "theoretical") yPos = yScale(Math.min(4.3, Math.max(0.2, lastPt.kwh)));
                if (ds.sys.id === "gb300") yPos = yScale(Math.min(4.35, Math.max(0.35, lastPt.kwh)));
                if (ds.sys.id === "gb200") yPos = yScale(Math.min(4.4, Math.max(0.5, lastPt.kwh)));
                if (ds.sys.id === "m5ultra") yPos = yScale(Math.min(4.45, Math.max(0.65, lastPt.kwh)));

                const labelGroup = g.append("g")
                    .attr("transform", `translate(${xScale(100) + 12}, ${yPos})`);

                labelGroup.append("circle")
                    .attr("cx", 0)
                    .attr("cy", 0)
                    .attr("r", 4)
                    .attr("fill", ds.sys.colorBase);

                labelGroup.append("text")
                    .attr("x", 8)
                    .attr("y", 4)
                    .attr("fill", "#f2faf6")
                    .style("font-size", "0.80rem")
                    .style("font-weight", "700")
                    .text(ds.sys.name);
            });

            // Dynamic Sweet Spot Annotations
            if (systems.find(s => s.id === "gb300")?.visible) {
                const gb300Data = computeCurve(systems.find(s => s.id === "gb300"), contextVal, quantVal);
                let minPt = gb300Data[0];
                gb300Data.forEach(p => { if (p.kwh < minPt.kwh) minPt = p; });

                if (minPt.b > 1 && minPt.kwh < 4.4 && minPt.bandInfo.active) {
                    const annX = xScale(minPt.b);
                    const annY = yScale(minPt.kwh);

                    g.append("circle")
                        .attr("cx", annX)
                        .attr("cy", annY)
                        .attr("r", 5)
                        .attr("fill", "#38bdf8")
                        .attr("stroke", "#f2faf6")
                        .attr("stroke-width", 1.8);

                    const textStr = `★ Min GB300: ${minPt.kwh.toFixed(2)} kWh (bs=${minPt.b})`;
                    const textWidth = textStr.length * 6.5;

                    g.append("rect")
                        .attr("x", annX - textWidth - 14)
                        .attr("y", annY - 26)
                        .attr("width", textWidth + 12)
                        .attr("height", 20)
                        .attr("rx", 4)
                        .attr("fill", "rgba(12, 32, 26, 0.92)")
                        .attr("stroke", "#1f4a3e");

                    g.append("text")
                        .attr("x", annX - 8)
                        .attr("y", annY - 12)
                        .attr("text-anchor", "end")
                        .attr("fill", "#f2faf6")
                        .style("font-size", "0.75rem")
                        .style("font-weight", "700")
                        .text(textStr);
                }
            }

            // Interactive Crosshair & Tooltip
            const crosshair = g.append("line")
                .attr("stroke", "#ff7222")
                .attr("stroke-width", 1.4)
                .attr("stroke-dasharray", "3,3")
                .attr("y1", 0)
                .attr("y2", height)
                .style("opacity", 0)
                .style("pointer-events", "none");

            const hoverOverlay = g.append("rect")
                .attr("width", width)
                .attr("height", height)
                .attr("fill", "transparent")
                .style("cursor", "crosshair");

            hoverOverlay.on("mousemove", function (event) {
                const [mouseX] = d3.pointer(event);
                const bVal = Math.round(xScale.invert(mouseX));
                if (bVal < 1 || bVal > 100) return;

                crosshair
                    .attr("x1", xScale(bVal))
                    .attr("x2", xScale(bVal))
                    .style("opacity", 0.9);

                let html = `
                    <div style="font-weight: 700; color: #ff7222; border-bottom: 1px solid #1a3c32; padding-bottom: 5px; margin-bottom: 8px; font-size: 0.90rem; display: flex; justify-content: space-between;">
                        <span>Batch Size: ${bVal}</span>
                        <span style="color: #79a595; font-size: 0.76rem; font-weight: 500;">${quantVal.label} | ${contextSteps[currentContextIdx].label}</span>
                    </div>
                `;

                datasets.forEach(ds => {
                    const pt = ds.points[bVal - 1];
                    const spillBadge = pt.isSpill 
                        ? `<span style="color: #ef4444; font-size: 0.70rem; background: rgba(239,68,68,0.2); border: 1px solid #ef4444; padding: 1px 5px; border-radius: 3px; font-weight: 700;">Spillover/Swap</span>`
                        : `<span style="color: #10b981; font-size: 0.70rem; background: rgba(16,185,129,0.2); border: 1px solid #10b981; padding: 1px 5px; border-radius: 3px; font-weight: 700;">In-VRAM</span>`;

                    const band = pt.bandInfo;
                    const dimStyle = !band.active ? "opacity: 0.45;" : "";

                    html += `
                        <div style="margin-bottom: 8px; border-left: 3px solid ${ds.sys.colorBase}; padding-left: 8px; ${dimStyle}">
                            <div style="font-weight: 700; color: #f2faf6; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                                <span>${ds.sys.name}</span>
                                ${spillBadge}
                            </div>
                            <div style="color: #d3e7de; font-size: 0.80rem; margin-top: 2px;">
                                Energia: <strong style="color: #ff9455;">${pt.kwh < 10 ? pt.kwh.toFixed(3) : '>10'} kWh/MTok</strong> (${pt.joules.toFixed(1)} J/tok)
                            </div>
                            <div style="display: flex; align-items: center; gap: 6px; margin-top: 3px;">
                                <span style="background: ${band.bgCol}; color: ${band.textCol}; border: 1px solid ${band.color}; padding: 1px 6px; border-radius: 3px; font-size: 0.72rem; font-weight: 700;">
                                    ${pt.user_tps.toFixed(1)} tok/s/user
                                </span>
                                <span style="color: #79a595; font-size: 0.75rem;">(Tot: ${pt.tps.toFixed(0)} tok/s)</span>
                            </div>
                        </div>
                    `;
                });

                tooltip.innerHTML = html;
                tooltip.style.display = "block";

                const tooltipWidth = tooltip.offsetWidth || 250;
                let left = margin.left + mouseX + 16;
                if (left + tooltipWidth > containerWidth - 20) {
                    left = margin.left + mouseX - tooltipWidth - 16;
                }
                tooltip.style.left = `${left}px`;
                tooltip.style.top = `${margin.top + 15}px`;
            });

            hoverOverlay.on("mouseleave", function () {
                crosshair.style.opacity = 0;
                tooltip.style.display = "none";
            });
        }

        // Initial Render
        renderChart();

        // Responsive Resize Listener
        window.addEventListener("resize", () => {
            renderChart();
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initRooflineChart);
    } else {
        initRooflineChart();
    }
})();
