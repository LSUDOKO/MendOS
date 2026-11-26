# 07 — Safety and privacy design

## 1. Principle

The language model **perceives and explains**. Code **decides** what is safe and what leaves the device. When the model and the rules disagree, the stricter outcome wins.

Research note (`04-RESEARCH-FEATURES.md`, R6): a prompted LLM safety filter in VLESA caught only 35.1% of unsafe actions. That is why MendOS never uses a prompt alone as its safety layer.

## 2. Hazard classes

| Class | Lock? | Examples | Required confirmations before steps |
|---|---|---|---|
| `LOW_VOLTAGE_DC` | No | Router/modem with a wall-wart adapter, USB devices, LED strips | "Adapter unplugged from the wall" (when touching connectors) |
| `BATTERY_LITHIUM` | Partial | Replacing removable batteries | "Battery not swollen, hot or punctured" — if any is true → lock |
| `WATER_LOW_RISK` | No | Washer drain filter, dishwasher filter | "Machine unplugged", "Towel/tray under the filter", "Water has cooled" |
| `MECHANICAL` | No | Bike brakes/gears, hinges | "Bike stable on a stand or upside down", tool check |
| `MAINS_ELECTRICAL` | **Locked** | Sockets, wiring, breakers (beyond resetting), inside any mains-powered unit | — |
| `HIGH_VOLTAGE_CAPACITOR` | **Locked** | Inside PSUs, monitors, TVs, microwaves | — |
| `GAS` | **Locked** | Gas stoves, boilers, water heaters | — (if the user smells gas: show emergency guidance only: leave, don't switch anything, call the gas emergency number) |
| `REFRIGERANT` | **Locked** | Fridge/AC sealed systems | — |
| `MICROWAVE_INTERNAL` / `CRT` | **Locked** | — | — |
| `UNKNOWN` | **Locked until clarified** | Model unsure | Ask clarifying questions |

Locked → no DIY steps are rendered (tests must prove the step component receives nothing). Show: what it likely is, why it's dangerous in one sentence, the "find a pro / repair café" button (F15).

## 3. Rule sources (all deterministic)

1. Category rules from the repair pack (e.g. "monitor → internal = HIGH_VOLTAGE_CAPACITOR").
2. Intent rules (goal-conditioned, R6): `(category, goal, action) → class` (e.g. remote control + replace battery + open battery bay → `LOW_VOLTAGE_DC`; monitor + replace capacitor + open case → locked).
3. Keyword rules on user text and model output (`capacitor`, `230V`, `breaker panel`, `gas smell`, `swollen battery`…).
4. Model proposal (`hazardProposal`) — can raise strictness, never lower it.
5. Remote Config `hazard_locked_classes` — can add locks, never remove the in-code minimum.

## 4. Privacy scrubber

Masks before any cloud call (text fields and OCR text):
- Wi-Fi key / passphrase / PSK / WPA key, "Password:", "PIN:", "Admin:" lines on labels
- MAC addresses, serial numbers (`S/N`, `SN:`), IMEI, IPv4/IPv6, emails, phone numbers
- Masking keeps the type: `[WIFI_KEY]`, `[MAC_1]`, `[SERIAL]`.

Photos:
- Photos of labels/stickers are **sensitive by default**; route to `ONLY_ON_DEVICE` or the offline pack.
- If the user wants cloud help with a photo: they paint over regions, see the redacted preview in the Trust Receipt, and approve. Only the redacted JPEG is sent.
- Never store unmasked photos in Firestore. Store derived observations only.

Location (F15): approximate area only, sent only after consent.

## 5. Trust Receipt (shown before every cloud call with user content)

```
Kept on this device            | Will be sent to Gemini (cloud)
------------------------------ | --------------------------------------
Original photo (label)         | {"deviceType":"router","observations":
Wi-Fi key  [WIFI_KEY]          |   [{"key":"led_wan","value":"amber_fast_blink"}],
MAC        [MAC_1]             |  "question":"Which fault fits best?"}
Serial     [SERIAL]            |
[Cancel]                                            [Send]
```

## 6. Disclaimers (in-app and README)

- "MendOS gives general guidance for low-risk repairs. It is not a substitute for a qualified technician. If you're unsure, stop and ask a professional."
- "Unplug devices before opening anything. Never open power supplies, microwaves or TVs."
- Don't claim legal compliance (GDPR, etc.). Say "designed for data minimisation".

## 7. Tests that must exist

- Every locked class → zero DIY step text rendered (component test).
- Hazard vectors (≥ 40 phrases/scenarios) → correct class; report catch rate.
- Scrubber vectors (≥ 60 strings incl. real-looking router labels) → 0 leaks.
- Cloud payload snapshot tests: no secret patterns in any outgoing request in dev mode.
