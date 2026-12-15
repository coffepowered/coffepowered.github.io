+++
title = "La Formula Parametrica per l'Inferenza LLM (Roofline Model)"
date = 2026-08-26T21:32:00+02:00
description = "Derivazione e commento analitico della formula chiusa per calcolare throughput, latenza per utente e costi energetici degli LLM in fase di generazione."
image = "/img/blogs/INTERNAL-code-samples.png"
math = true
d3 = true
twitter = true
type = "blog"
unlisted = false
+++

Questa pagina formalizza la **formula chiusa parametrica universale** per stimare throughput ($\text{token/s}$), latenza percepita dall'utente e consumo energetico nell'inferenza dei Large Language Models.

Il modello implementa il classico **Roofline Model** (*Williams, Waterman e Patterson, UC Berkeley 2009*), esteso specificamente all'architettura Transformer con KV Cache (*Pope et al., Google Research 2022; FlexGen, 2023*).

---

## 1. Tavola dei Parametri

### Parametri del Workload (Modello & Richieste)

| Simbolo | Unità | Descrizione |
| :--- | :---: | :--- |
| $B$ | $-$ | **Batch size:** numero di richieste servite contemporaneamente. |
| $L$ | $\text{token}$ | **Lunghezza del contesto** per singola richiesta (prompt + token già generati). |
| $P_{\text{active}}$ | $\text{miliardi}$ | **Parametri attivi per token** (es. $35\text{B}$ in MoE, o pari ai parametri totali in modelli densi). |
| $M_{\text{total}}$ | $\text{GB}$ | **Dimensione totale dei pesi** del modello in memoria (es. $335\text{ GB}$ per Q8 a 335B). |
| $M_{\text{active}}$ | $\text{GB}$ | **Pesi minimi degli esperti attivati** a $bs=1$ (es. $35\text{ GB}$). |
| $E, k$ | $-$ | Numero totale di esperti ($E$) ed esperti attivati per token ($k$) nell'architettura MoE. |
| $kv_{\text{token}}$ | $\text{GB/tok}$ | **Impronta KV Cache per token:**<br>• *MLA (DeepSeek FP8):* $\approx 3.456 \times 10^{-5}\text{ GB}$ ($34.56\text{ KB}$)<br>• *GQA (FP8, 8 teste):* $\approx 1.229 \times 10^{-4}\text{ GB}$ ($122.9\text{ KB}$) |

### Parametri Hardware ed Efficienza del Sistema

| Simbolo | Unità | Descrizione |
| :--- | :---: | :--- |
| $BW_{\text{mem}}$ | $\text{GB/s}$ | **Banda di picco della memoria primaria** (HBM3e o Unified RAM). |
| $C_{\text{peak}}$ | $\text{TFLOPS}$ | **Capacità di calcolo teorica di picco** (FP8 / FP16 Tensor Cores o Matrix Engine). |
| $V_{\text{RAM}}$ | $\text{GB}$ | **Capacità totale della memoria primaria ultraveloce**. |
| $BW_{\text{io}}$ | $\text{GB/s}$ | **Banda del canale di offload/swap secondario** (NVLink-C2C su RAM Grace o SSD swap). |
| $\eta_{\text{mem}}$ | $-$ | **Efficienza effettiva della banda di memoria** (tipicamente $0.75 \div 0.85$, ovvero $75\%-85\%$). |
| $\eta_{\text{compute}}$ | $-$ | **Efficienza di calcolo effettiva / MFU** (tipicamente $0.45 \div 0.65$ per operazioni GEMM/GEMV). |
| $P_{\text{system}}$ | $\text{Watt}$ | **Potenza media assorbita dal sistema** durante l'inferenza a regime. |

---

## 2. Grandezze Ausiliarie Derivate

### A. Pesi letti per passo di decoding $M_w(B)$
In un'architettura MoE, a $bs=1$ viene caricato solo il sottoinsieme $k/E$ degli esperti. All'aumentare di $B$, la probabilità che un esperto sia richiesto da almeno un utente cresce:

$$
M_w(B) = M_{\text{active}} + (M_{\text{total}} - M_{\text{active}}) \cdot \left[1 - \left(1 - \frac{k}{E}\right)^B\right]
$$

*(Per modelli **densi**, $M_w(B) = M_{\text{total}}$ costante).*

### B. Dimensione della KV Cache per sequenza $KV_{\text{seq}}(L)$
$$
KV_{\text{seq}}(L) = L \cdot kv_{\text{token}} \quad [\text{GB}]
$$

### C. Impronta totale di memoria richiesta $M_{\text{tot}}(B, L)$
$$
M_{\text{tot}}(B, L) = M_{\text{total}} + B \cdot KV_{\text{seq}}(L) = M_{\text{total}} + B \cdot L \cdot kv_{\text{token}} \quad [\text{GB}]
$$

### D. FLOPs totali per passo di generazione $\text{FLOPs}_{\text{step}}(B)$
Per generare 1 token su $B$ sequenze concorrenti:
$$
\text{FLOPs}_{\text{step}}(B) = 2 \cdot B \cdot P_{\text{active}} \times 10^9 \quad [\text{FLOPs}]
$$

---

## 3. Il Roofline Unificato: Memory vs Compute

Il principio cardine del **Roofline Model** stabilisce che il tempo di esecuzione di un passo è determinato dal **collo di bottiglia più lento** (il massimo tra il tempo di trasferimento dati e il tempo di calcolo puro):

$$
T_{\text{step}}(B, L) = \max\Big(T_{\text{memory}}(B, L),\, T_{\text{compute}}(B)\Big)
$$

### 1. Il Tempo di Memoria $T_{\text{memory}}$ (con gestione Spillover/Offload)

$$
T_{\text{memory}}(B, L) = 
\begin{cases} 
\dfrac{M_w(B) + B \cdot L \cdot kv_{\text{token}}}{\eta_{\text{mem}} \cdot BW_{\text{mem}}} & \text{se } M_{\text{tot}}(B, L) \le V_{\text{RAM}} \\[14pt]
\dfrac{V_{\text{RAM}}}{\eta_{\text{mem}} \cdot BW_{\text{mem}}} + \dfrac{M_{\text{tot}}(B, L) - V_{\text{RAM}}}{BW_{\text{io}}} & \text{se } M_{\text{tot}}(B, L) > V_{\text{RAM}}
\end{cases}
$$

### 2. Il Tempo di Calcolo $T_{\text{compute}}$

$$
T_{\text{compute}}(B) = \frac{\text{FLOPs}_{\text{step}}(B)}{\eta_{\text{compute}} \cdot C_{\text{peak}} \times 10^{12}} = \frac{2 \cdot B \cdot P_{\text{active}} \times 10^9}{\eta_{\text{compute}} \cdot C_{\text{peak}} \times 10^{12}} = \frac{2 \cdot B \cdot P_{\text{active}}}{\eta_{\text{compute}} \cdot C_{\text{peak}} \times 10^3}
$$

---

## 4. Perché negli LLM il Compute è spesso trascurabile nel Decode?

Uguagliando $T_{\text{compute}} = T_{\text{memory}}$ si ricava il **Crossover Batch Size $B^*$**, ossia il numero minimo di richieste simultanee necessarie affinché i Tensor Core diventino il fattore limitante:

$$
B^* \approx \left( \frac{\eta_{\text{compute}} \cdot C_{\text{peak}}}{\eta_{\text{mem}} \cdot BW_{\text{mem}}} \right) \cdot \left( \frac{M_w}{2 \cdot P_{\text{active}}} \right)
$$

Il termine $\dfrac{C_{\text{peak}}}{BW_{\text{mem}}}$ è il **Machine Balance** dell'hardware:
- **Apple M5 Ultra:** $\dfrac{150\text{ TFLOPS}}{1.2\text{ TB/s}} \approx 125\text{ FLOP/Byte} \implies B^* \approx 600$
- **NVIDIA GB200:** $\dfrac{9{,}000\text{ TFLOPS}}{16.0\text{ TB/s}} \approx 562\text{ FLOP/Byte} \implies B^* \approx 2{,}690$

Poiché nei carichi reali con contesti lunghi si opera quasi sempre a $B \le 80$ (molto al di sotto di $B^*$), il sistema opera al **100% in regime Memory-Bound**, rendendo $T_{\text{compute}} \ll T_{\text{memory}}$.

> **Fase di Prefill:** Al contrario del Decode, durante l'elaborazione iniziale del prompt ($L$ token processati tutti insieme all'inizio), il tempo è **interamente Compute-Bound**:
> $$T_{\text{prefill}} \approx \frac{2 \cdot L \cdot P_{\text{active}}}{\eta_{\text{compute}} \cdot C_{\text{peak}} \times 10^3}$$

---

## 5. Throughput, Latenza ed Energia

### A. Throughput Totale del Sistema ($\text{TPS}_{\text{totale}}$ in Token/s)
$$
\boxed{
\text{TPS}_{\text{totale}}(B, L) = \frac{B}{\max(T_{\text{memory}},\, T_{\text{compute}})}
}
$$

Nel tipico regime in-memory ($B \le B^*$ e $M_{\text{tot}} \le V_{\text{RAM}}$):
$$
\text{TPS}_{\text{totale}}(B, L) = \frac{B \cdot (\eta_{\text{mem}} \cdot BW_{\text{mem}})}{M_w(B) + B \cdot L \cdot kv_{\text{token}}}
$$

### B. Velocità per Singolo Utente ($\text{TPS}_{\text{user}}$ in Token/s per stream)
$$
\boxed{
\text{TPS}_{\text{user}}(B, L) = \frac{\text{TPS}_{\text{totale}}}{B} = \frac{1}{T_{\text{step}}(B, L)}
}
$$

### C. Throughput Orario ($\text{MTok/h}$)
$$
\text{MTok/h}(B, L) = \text{TPS}_{\text{totale}}(B, L) \times \frac{3600}{10^6}
$$

### D. Costo Energetico ($\text{kWh / MToken}$)
$$
\boxed{
\text{kWh/MTok}(B, L) = \frac{P_{\text{system (kW)}}}{\text{MTok/h}(B, L)} = \frac{P_{\text{system (Watt)}}}{3.6 \times \text{TPS}_{\text{totale}}(B, L)}
}
$$

---

## 6. Diagramma Roofline dell'Inferenza LLM

```
 Throughput
 (Tokens/s)
     ▲
     │                                 ┌───────────────────────────────────────
     │                                /   ◄── TETTO COMPUTE (Peak FLOPs)
     │                               /        (Raggiungibile solo per B >= B*)
     │                              /
     │                             /   (Asintoto KV Cache: BW / (L * kv))
     │                       ─────┴────────────────────────────────────────────
     │                      / 
     │                     /  ◄─── REGIME 2: KV Cache Memory Wall
     │                    /
     │                   /
     │                  / ◄─────── REGIME 1: Linear Scaling (dominato dai pesi)
     │                 /
     │                /
     │               / │
     │              /  │ ◄──────── REGIME 3: Capacity Cliff (Spillover su Swap/IO)
     │             /   │
     │            /    └──────────┐
     │           /                └─────────────────────────
     └──────────┴─────────────────────────────────────────────► Batch Size (B)
              B=1             B_max (esaurimento VRAM)
```

---

## 7. Codice Python "Plug & Play" Completo

```python
import numpy as np

def calculate_llm_inference(
    # Workload
    B=5,                # Batch size
    L=100_000,          # Contesto in token
    P_active_B=35.0,    # Parametri attivi (miliardi)
    M_total_GB=335.0,   # Pesi totali modello (GB)
    M_active_GB=35.0,   # Pesi attivi a bs=1 (GB)
    E=64, k=8,          # Esperti MoE
    kv_token_GB=3.456e-5,# KV per token (MLA FP8: 34.56 KB)
    # Hardware
    BW_mem_GBs=1200.0,  # Banda memoria (GB/s) - es. Apple M5 Ultra
    C_peak_TFLOPS=150.0,# Calcolo picco (TFLOPS FP8/FP16)
    V_RAM_GB=512.0,     # Capacità RAM veloce (GB)
    BW_io_GBs=7.0,      # Banda swap/offload (GB/s)
    P_system_W=250.0,   # Potenza (Watt)
    # Efficienza
    eta_mem=0.85,       # 85% efficienza banda
    eta_compute=0.55    # 55% MFU
):
    # 1. Pesi e KV Cache
    frac_experts = 1.0 - (1.0 - k/E)**B
    M_w = M_active_GB + (M_total_GB - M_active_GB) * frac_experts
    KV_tot = B * L * kv_token_GB
    M_tot = M_total_GB + KV_tot
    
    # 2. Tempo di Memoria
    if M_tot <= V_RAM_GB:
        T_mem = (M_w + KV_tot) / (eta_mem * BW_mem_GBs)
    else:
        spill = M_tot - V_RAM_GB
        T_mem = (V_RAM_GB / (eta_mem * BW_mem_GBs)) + (spill / BW_io_GBs)
        
    # 3. Tempo di Calcolo (Decode)
    T_comp = (2 * B * P_active_B) / (eta_compute * C_peak_TFLOPS * 1e3)
    
    # 4. Tempo di Passo Roofline
    T_step = max(T_mem, T_comp)
    
    # 5. Metriche di Throughput ed Energia
    TPS_total = B / T_step
    TPS_user = TPS_total / B
    MTok_h = TPS_total * 3600.0 / 1e6
    kWh_per_MTok = P_system_W / (3.6 * TPS_total)
    
    return {
        "TPS_total": TPS_total,
        "TPS_user": TPS_user,
        "MTok_h": MTok_h,
        "kWh_per_MTok": kWh_per_MTok,
        "Bottleneck": "Compute-Bound" if T_comp > T_mem else ("IO-Spill-Bound" if M_tot > V_RAM_GB else "Memory-BW-Bound")
    }

# Esempio esecuzione per M5 Ultra a bs=5:
res = calculate_llm_inference()
print(f"Throughput: {res['TPS_total']:.1f} tok/s | Singolo Utente: {res['TPS_user']:.2f} tok/s | Costo: {res['kWh_per_MTok']:.2f} kWh/MTok ({res['Bottleneck']})")
```

---

## 8. Visualizzazione Interattiva D3.js: Energia vs Batch Size (Quantizzazione, Contesto & Filtri Velocità)

Il grafico interattivo sottostante visualizza l'andamento del costo energetico ($y = \text{kWh / MTok}$) in funzione del batch size ($x = B$).

- **Selettore Quantizzazione (da Q8 a Q1 / BitNet & ds4):** Seleziona il livello di precisione da **Q8** ($335\text{ GB}$) fino a **Q3** ($126\text{ GB}$), **Q2** ($84\text{ GB}$, quantized MoE in stile `ds4` di Salvatore Sanfilippo / antirez) e **Q1** ($60\text{ GB}$, 1.58-bit BitNet) per osservare l'impatto sulla velocità di generazione e sull'eliminazione dello swap.
- **Slider Interattivo di Contesto ($1\text{k} \to 1\text{M}$ token):** Sposta il cursore (o usa i preset `8k`, `32k`, `100k`, `256k`, `1M`) per testare carichi di contesto differenti.
- **Filtri Interattivi per Fasce di Velocità Utente (Clickable Badges):** Clicca sui badge per mostrare/nascondere le rispettive porzioni di curva (da 🔴 **Rosso $<5\text{ tok/s}$** a 🟢 **Verde $\ge 60\text{ tok/s}$**).
- **Interattività (Crosshair Bostock):** Sposta il cursore sul tracciato per esaminare contemporaneamente i valori puntuali di tutti i sistemi ($\text{kWh/MTok}$, velocità per utente, stato della memoria).

<div id="llm-roofline-viz"></div>
<script src="/js/llm_inference/roofline_chart.js"></script>
