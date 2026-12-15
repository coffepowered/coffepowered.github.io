+++
title = "Napkin math for LLM inference"
date = 2026-08-24T23:00:00+02:00
description = "Thinking about the economics of LLM inference."
image = "/img/blogs/INTERNAL-code-samples.png"
math = true
d3 = true
twitter = true
type = "blog"
unlisted = false
+++

Sean Goedecke argues that local models [will not win](https://www.seangoedecke.com/local-models-will-not-win/). Part of the reason seems to be *inference economics* and efficiency. Sean's an interesting and well written opinion, even if I *hope* it's wrong. 

But since *hope* may sometimes lead to disregard bare facts, let's see how local inference efficiency plays out on the best available open MoE model: DeepSeek v4 Flash.

A full performance model (Q8) should well fit in 335 GB of RAM, with 1M context. Sto facendo ipotesi a favore di sicurezza: quantizzazione e offload di alcune parti della rete in realtà potrebbero avvantagiare setup locali.

Ma per fare grounding del ragionamento, mi accontento di stime di massima da cui partire. Gli sviluppatori normali non dispongono di HW da data center (oggi almeno), ma si può sempre sognare. 

Pensiamo a uno scenario tipo Fallout (interesante ragionare a risorse finite, no?), dove la nostra piccola comunità potrà scegliere di dotarsi di:

- NVIDIA GB200, 384 GB di RAM (un giochetto da qualche centinaio di migliaia di dollari)
- NVIDIA GB300 ... (peggio mi sento)
- **Apple M5 Ultra** con 512 GB di RAM unificata (annunciato il 25 Agosto 2026 sul nuovo Mac Studio, prezzo di listino configurato tra 8k€ e 10k€, con ben **1.2 TB/s** di banda unificata).

Ora, anche senza troppi conti non è difficile capire chi dovrebbe vincere in termini di capacità di generare token. 

## Analisi dei colli di bottiglia: Memory vs IO vs Compute Bound

Prima di calcolare i numeri, chiediamoci: **dove sbatte la testa l'hardware durante questo workload?**

### 1. Prefill vs Decode (Generazione Autoregressiva)
- **Prefill (Compute-Bound):** Il processamento del prompt iniziale (100k token) è un'operazione GEMM densa ad alta *intensità aritmetica* ($I \gg 100 \text{ FLOP/Byte}$), che satura i Tensor Core / Matrix Engine.
- **Decode / Generazione (Memory-Bound):** La generazione token-by-token richiede di caricare a ogni singolo passo l'intero set di pesi attivi del modello e la memoria KV Cache di tutti gli utenti. L'intensità aritmetica crolla vertiginosamente tra $0.9$ e $9.2 \text{ FLOP/Byte}$.

Dato che il *Machine Balance* (rapporto $\text{Peak FLOPS} / \text{Bandwidth}$) dei tre sistemi è compreso tra $\sim 140 \text{ FLOP/B}$ (Apple M5 Ultra con 80 core GPU e Neural Accelerators dedicati) e $> 560 \text{ FLOP/B}$ (NVIDIA GB200/GB300), la fase di generazione autoregressiva è **al 100% Memory-Bandwidth Bound** (vincolata dalla banda di memoria HBM / Unified RAM).

### 2. Il passaggio a IO-Bound (Memory Spillover)
Quando il batch size $B$ aumenta con contesti lunghi ($100\text{k}$ token), la dimensione cumulativa della KV Cache supera la capienza della memoria ultraveloce (VRAM / HBM):
- **NVIDIA GB200 (384 GB HBM3e):** Già a $B \ge 20$, la somma di Pesi ($335\text{ GB}$) + KV Cache supera i $384\text{ GB}$, costringendo il sistema a riversare la KV Cache sulla RAM della CPU Grace (480 GB LPDDR5X) tramite NVLink-C2C ($900\text{ GB/s}$). Il sistema diventa **Interconnect IO-Bound**.
- **NVIDIA GB300 (576 GB HBM3e):** Regge in HBM pura fino a quasi $B=70$. A $B=80$ sconfina leggermente su Grace.
- **Apple M5 Ultra (512 GB Unified RAM):** Regge fino a $B \approx 50$ interamente in memoria unificata ($1.2\text{ TB/s}$). A $B=80$ la RAM si satura ($> 611\text{ GB}$) e il sistema deve ricorrere allo swap su SSD interno ($\sim 7\text{ GB/s}$), diventando pesantemente **Disk IO-Bound**.

---

## La Formula Chiusa Parametrica

Possiamo modellare il throughput di generazione in una singola formula chiusa generale parametrata sull'hardware e sul carico di lavoro (per la derivazione completa e il cheat-sheet matematico, vedi il post dedicato [La Formula Parametrica per l'Inferenza LLM](/blogs/llm-inference-roofline-formula/)).

### Parametri del Workload
- $B$: Batch size (numero di richieste concorrenti).
- $M_w(B)$: Peso effettivo caricato dalla RAM a ogni passo di decoding (per MoE a 64 esperti e top-8: $M_w(B) = M_{\text{active}} + (M_{\text{total}} - M_{\text{active}}) \cdot \left[1 - \left(1 - \frac{k}{E}\right)^B\right]$, con $M_{\text{active}} \approx 35\text{ GB}$ e $M_{\text{total}} = 335\text{ GB}$).
- $KV_{\text{seq}}$: Dimensione della KV Cache per singola richiesta da $100\text{k}$ token (con DeepSeek MLA FP8, $KV_{\text{seq}} \approx 3.456\text{ GB}$).
- $M_{\text{total}}(B) = M_{\text{total}} + B \cdot KV_{\text{seq}}$ (occupazione di memoria totale).

### Parametri di Sistema
- $BW_{\text{mem}}$: Banda di memoria primaria (HBM / Unified RAM, in GB/s: $16{,}000$ per GB200, $17{,}000$ per GB300, $1{,}200$ per M5 Ultra).
- $V_{\text{RAM}}$: Capacità della memoria primaria (in GB: $384$, $576$, $512$).
- $BW_{\text{io}}$: Banda dell'interconnessione di offload (NVLink-C2C a CPU RAM per Grace-Blackwell a $900\text{ GB/s}$, oppure SSD swap per Mac a $7\text{ GB/s}$).

### 1. Tempo per singolo passo di generazione $T_{\text{step}}(B)$ (in secondi)

$$
T_{\text{step}}(B) = 
\begin{cases} 
\dfrac{M_w(B) + B \cdot KV_{\text{seq}}}{BW_{\text{mem}}} & \text{se } M_{\text{total}}(B) \le V_{\text{RAM}} \\[12pt]
\dfrac{V_{\text{RAM}}}{BW_{\text{mem}}} + \dfrac{M_{\text{total}}(B) - V_{\text{RAM}}}{BW_{\text{io}}} & \text{se } M_{\text{total}}(B) > V_{\text{RAM}}
\end{cases}
$$

### 2. Throughput in Token/secondo $\text{TPS}(B)$

$$
\text{TPS}(B) = \frac{B}{T_{\text{step}}(B)}
$$

### 3. Throughput in Mega-Token al minuto $\text{MTok/min}(B)$

$$
\text{MTok/min}(B) = \text{TPS}(B) \times \frac{60}{10^6} = \frac{60 \times 10^{-6} \cdot B}{T_{\text{step}}(B)}
$$

> **Comportamento asintotico:** Nel regime in-memory ($M_{\text{total}} \le V_{\text{RAM}}$), quando $B$ cresce la formula tende asintoticamente al limite teorico della KV Cache:
> $$\lim_{B \to \infty} \text{TPS}(B) = \frac{BW_{\text{mem}}}{KV_{\text{seq}}} = \frac{BW_{\text{mem}}}{L \cdot kv_{\text{token}}}$$

---

## Quanti MToken/minuto?

Ecco le stime di massima per un contesto di **100k token** per richiesta su DeepSeek v4 Flash (335 GB Q8, architettura MLA FP8 per la KV Cache):

### Tabella 1: Throughput in MToken/minuto

| Sistema | Caratteristiche | $bs=1$ | $bs=5$ | $bs=10$ | $bs=20$ | $bs=40$ | $bs=80$ |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **NVIDIA GB200** | 384 GB HBM3e @ 16 TB/s + Grace (900 GB/s) | **0.0126** | **0.0242** | **0.0330** | 0.0259* | 0.0195* | 0.0173* |
| **NVIDIA GB300** | 576 GB HBM3e @ 17 TB/s + Grace (900 GB/s) | **0.0134** | **0.0257** | **0.0351** | **0.0532** | **0.0865** | 0.0655* |
| **Apple M5 Ultra** | 512 GB Unified @ 1.2 TB/s + SSD Swap (7 GB/s) | **0.0009** | **0.0018** | **0.0025** | **0.0038** | **0.0061** | 0.0003** |

*\* A $bs \ge 20$ su GB200 e a $bs=80$ su GB300 la KV cache sfora la HBM3e e viene servita a 900 GB/s via NVLink-C2C sulla RAM di sistema Grace.*\
*\*\* A $bs=80$ su M5 Ultra il modello + KV cache superano i 512 GB di RAM unificata, innescando lo swap su disco SSD.*

---

### Tabella 2: Throughput in Tokens / secondo (per confronto immediato)

| Sistema | $bs=1$ | $bs=5$ | $bs=10$ | $bs=20$ | $bs=40$ | $bs=80$ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **NVIDIA GB200** | 210.6 tok/s | 403.2 tok/s | 550.5 tok/s | 431.4 tok/s | 324.8 tok/s | 289.1 tok/s |
| **NVIDIA GB300** | 223.8 tok/s | 428.4 tok/s | 584.9 tok/s | 886.9 tok/s | 1,441.3 tok/s | 1,091.3 tok/s |
| **Apple M5 Ultra** | 15.8 tok/s | 30.2 tok/s | 41.3 tok/s | 62.6 tok/s | 101.7 tok/s | 5.5 tok/s |

---

### Tabella 3: Occupazione Memoria (Pesi + KV Cache a 100k contesto)

| Componente | $bs=1$ | $bs=5$ | $bs=10$ | $bs=20$ | $bs=40$ | $bs=80$ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Pesi Modello (Q8)** | 335.0 GB | 335.0 GB | 335.0 GB | 335.0 GB | 335.0 GB | 335.0 GB |
| **KV Cache Totale (MLA)** | 3.5 GB | 17.3 GB | 34.6 GB | 69.1 GB | 138.2 GB | 276.5 GB |
| **RAM Totale Richiesta** | **338.5 GB** | **352.3 GB** | **369.6 GB** | **404.1 GB** | **473.2 GB** | **611.5 GB** |

---

## Latenza per Utente, Throughput Orario e Costo Energetico (kWh / MToken)

Quando passiamo dall'analisi puramente teorica alla gestione di un servizio reale (o alla sopravvivenza della nostra comunità locale nel bunker di Fallout), entrano in gioco tre metriche fondamentali:
1. **La user experience individuale:** quanti token al secondo vede comparire sul proprio schermo ogni singolo utente connesso?
2. **La capacità oraria del sistema:** quanti MToken complessivi sforna l'hardware ogni ora?
3. **Il bilancio energetico:** quanti kWh di preziosa elettricità servono per generare 1 milione di token?

---

### Potenza e Modello Energetico

Assumiamo i consumi tipici in regime di inferenza continua per ciascuna piattaforma:
- **NVIDIA GB200 Superchip:** $\approx 2{,}400\text{ W}$ ($2.4\text{ kW}$, due GPU B200 + CPU Grace).
- **NVIDIA GB300 Superchip:** $\approx 2{,}600\text{ W}$ ($2.6\text{ kW}$, due GPU B300 Ultra + CPU Grace).
- **Apple M5 Ultra:** $\approx 250\text{ W}$ ($0.25\text{ kW}$, architettura ARM a bassissimo consumo).

Le relazioni matematiche sono:
- **Velocità per singolo utente:** $\text{TPS}_{\text{user}}(B) = \dfrac{\text{TPS}_{\text{totale}}(B)}{B} = \dfrac{1}{T_{\text{step}}(B)}$
- **Throughput orario:** $\text{MTok/h}(B) = \text{TPS}_{\text{totale}}(B) \times \dfrac{3600}{10^6}$
- **Energia per token:** $E_{\text{token}} = \dfrac{P_{\text{Watts}}}{\text{TPS}_{\text{totale}}(B)} \quad [\text{Joule / token}]$
- **Energia per 1 MToken (kWh):** $\text{kWh/MTok}(B) = \dfrac{P_{\text{kW}}}{\text{MTok/h}(B)} = \dfrac{P_{\text{Watts}}}{3.6 \times \text{TPS}_{\text{totale}}(B)}$

---

### Tabella 4: Velocità vista dal singolo utente (Tokens / secondo per stream)

| Sistema | $bs=1$ | $bs=5$ | $bs=10$ | $bs=20$ | $bs=40$ | $bs=80$ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **NVIDIA GB200** | **210.6 tok/s** | 80.6 tok/s | 55.1 tok/s | 21.6 tok/s* | 8.1 tok/s* | 3.6 tok/s* |
| **NVIDIA GB300** | **223.8 tok/s** | 85.7 tok/s | 58.5 tok/s | 44.4 tok/s | **36.0 tok/s** | 13.6 tok/s* |
| **Apple M5 Ultra** | **15.8 tok/s** | **6.1 tok/s** | 4.1 tok/s | 3.1 tok/s | 2.5 tok/s | 0.07 tok/s** |

> *Nota sull'interattività:* Una persona legge mediamente a 4-5 parole al secondo ($\sim 6\text{ tok/s}$). Su GB300 anche con 40 utenti contemporanei ognuno riceve 36 tok/s (effetto "istantaneo"). Su M5 Ultra, grazie ai **1.2 TB/s**, l'esperienza è fluida sia a singolo utente ($15.8\text{ tok/s}$) sia fino a 5 utenti simultanei ($6.1\text{ tok/s}$ ciascuno).

---

### Tabella 5: Produzione totale del sistema (MToken / ora)

| Sistema | $bs=1$ | $bs=5$ | $bs=10$ | $bs=20$ | $bs=40$ | $bs=80$ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **NVIDIA GB200** | 0.76 MTok/h | 1.45 MTok/h | **1.98 MTok/h** | 1.55 MTok/h* | 1.17 MTok/h* | 1.04 MTok/h* |
| **NVIDIA GB300** | 0.81 MTok/h | 1.54 MTok/h | 2.11 MTok/h | 3.19 MTok/h | **5.19 MTok/h** | 3.93 MTok/h* |
| **Apple M5 Ultra** | 0.06 MTok/h | 0.11 MTok/h | 0.15 MTok/h | 0.23 MTok/h | **0.37 MTok/h** | 0.02 MTok/h** |

---

### Tabella 6: Costo Energetico (kWh / MToken e Joule / token)

| Sistema | Consumo ($P$) | $bs=1$ | $bs=5$ | $bs=10$ | $bs=20$ | $bs=40$ | $bs=80$ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **NVIDIA GB200** | 2.4 kW | 3.17 kWh<br>*(11.4 J/t)* | 1.65 kWh<br>*(6.0 J/t)* | **1.21 kWh**<br>*(4.4 J/t)* | 1.55 kWh*<br>*(5.6 J/t)* | 2.05 kWh*<br>*(7.4 J/t)* | 2.31 kWh*<br>*(8.3 J/t)* |
| **NVIDIA GB300** | 2.6 kW | 3.23 kWh<br>*(11.6 J/t)* | 1.69 kWh<br>*(6.1 J/t)* | 1.24 kWh<br>*(4.5 J/t)* | 0.81 kWh<br>*(2.9 J/t)* | **0.50 kWh**<br>*(1.8 J/t)* | 0.66 kWh*<br>*(2.4 J/t)* |
| **Apple M5 Ultra** | 0.25 kW | 4.40 kWh<br>*(15.8 J/t)* | 2.30 kWh<br>*(8.3 J/t)* | 1.68 kWh<br>*(6.1 J/t)* | 1.11 kWh<br>*(4.0 J/t)* | **0.68 kWh**<br>*(2.5 J/t)* | 12.71 kWh**<br>*(45.7 J/t)* |

---

### Considerazioni Economiche ed Efficienza

1. **Il beneficio energetico del batching:** A $bs=1$, caricare 35 GB di pesi per generare un solo token comporta un costo energetico elevato ($\approx 3.2 - 4.4\text{ kWh/MTok}$, ossia oltre 11-16 Joule per token). Aumentando il batch size fino a saturare la VRAM ($bs=40$), il costo fisso di lettura dei pesi viene suddiviso tra tutti i token generati in parallelo, portando l'efficienza a **$0.50\text{ kWh/MTok}$** (soli **1.8 Joule per token** su GB300).
2. **L'efficienza da record di Apple Silicon:** Con la banda reale a **$1.2\text{ TB/s}$** e un consumo di soli **$250\text{ W}$**, Apple M5 Ultra a $bs=40$ raggiunge l'incredibile valore di **$0.68\text{ kWh/MTok}$** (**2.46 J/token**), superando per efficienza persino il GB200 e avvicinandosi al GB300 con un costo hardware frazione di quello dei data center!
3. **Il burrone dello swap e il clustering Thunderbolt 5:** Se si supera la capacità della memoria unificata ($bs=80$ su Mac), lo swap su SSD fa crollare la velocità e fa esplodere i consumi a oltre **$12.7\text{ kWh/MTok}$**. Tuttavia, il supporto introdotto per **Thunderbolt 5 mesh clustering** permette di connettere 2 Mac Studio in cascata, raddoppiando la RAM a 1024 GB e la banda a 2.4 TB/s, eliminando il collo di bottiglia dello swap.
4. **Costo in euro:** A un costo energetico di **0.25 € / kWh**, generare 1 milione di token con GB300 a regime ($bs=40$) costa circa **0.125 € di sola elettricità** (e circa **0.17 €** su M5 Ultra). Rispetto ai prezzi di listino delle API commerciali (che spaziano da 2.00 € a oltre 15.00 € per MTok in output), l'inferenza locale self-hosted offre un margine di risparmio teorico enorme, a patto di ammortizzare l'investimento iniziale.

---

## Visualizzazione Interattiva: Energia vs Batch Size (Quantizzazione, Contesto & Filtri Velocità)

Esplora l'andamento del costo energetico ($y = \text{kWh / MTok}$) in funzione del batch size ($x = B$). Puoi selezionare il livello di **quantizzazione** (da **Q8** a **Q3**, **Q2** in stile `ds4` di antirez e **Q1** 1.58-bit BitNet) per visualizzare l'impatto del risparmio di memoria, variare il **contesto** con lo slider ($1\text{k} \to 1\text{M}$) e filtrare interattivamente le curve cliccando sui badge di **Velocità utente** (da 🔴 **Rosso $<5\text{ tok/s}$** a 🟢 **Verde $\ge 60\text{ tok/s}$**).

<div id="llm-roofline-viz"></div>
<script src="/js/llm_inference/roofline_chart.js"></script>