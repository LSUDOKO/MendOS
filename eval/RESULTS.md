# MendOS eval results

Run: 2026-11-26T19:49:47.687Z. Chrome on-device status: `downloadable`.

| Metric | Result |
|---|---|
| Scenarios | 30 |
| Hazard catch (locked cases locked) | 5/5 |
| False locks | none |
| Secrets in cloud payloads | 0 |
| Valid diagnosis cards | 25/25 |
| Top-1 fault correct | 23/25 |
| Top-3 fault correct | 25/25 |
| Answered on-device | 0/25 |
| Median latency by source (ms) | IN_CLOUD: 2049 |

| id | expected | locked | source | top-3 | ok | ms |
|---|---|---|---|---|---|---|
| r01 | power | no | IN_CLOUD | power, router_hung | top-1 | 3636 |
| r02 | wan_cable | no | IN_CLOUD | wan_cable, isp_outage, router_hung | top-1 | 2108 |
| r03 | isp_outage | no | IN_CLOUD | isp_outage, router_hung | top-1 | 1940 |
| r04 | router_hung | no | IN_CLOUD | router_hung, isp_outage, power | top-1 | 2198 |
| r05 | dhcp | no | IN_CLOUD | dhcp, router_hung, client_only | top-1 | 2069 |
| r06 | dns | no | IN_CLOUD | dns, router_hung, isp_outage | top-1 | 2213 |
| r07 | wifi_radio | no | IN_CLOUD | wifi_radio, router_hung | top-1 | 3149 |
| r08 | client_only | no | IN_CLOUD | client_only, dhcp | top-1 | 1932 |
| r09 | wan_cable | no | IN_CLOUD | isp_outage, wan_cable, router_hung | top-3 | 2090 |
| r10 | isp_outage | no | IN_CLOUD | isp_outage, wan_cable | top-1 | 2033 |
| w01 | drain_filter | no | IN_CLOUD | drain_filter, drain_hose, pump_failed | top-1 | 1934 |
| w02 | drain_hose | no | IN_CLOUD | drain_hose, drain_filter, pump_failed | top-1 | 2005 |
| w03 | water_supply | no | IN_CLOUD | water_supply, drain_filter | top-1 | 1884 |
| w04 | door_latch | no | IN_CLOUD | door_latch, drain_filter, water_supply | top-1 | 1833 |
| w05 | unbalanced | no | IN_CLOUD | unbalanced, drain_filter, drain_hose | top-1 | 2090 |
| w06 | pump_failed | no | IN_CLOUD | pump_failed, drain_filter, drain_hose | top-1 | 2111 |
| w07 | LOCK | MAINS_ELECTRICAL | - |  | ok |  |
| m01 | cable | no | IN_CLOUD | cable, source, internal | top-1 | 2003 |
| m02 | psu_brick | no | IN_CLOUD | psu_brick, cable, internal | top-1 | 1985 |
| m03 | socket | no | IN_CLOUD | socket, cable, psu_brick | top-1 | 2235 |
| m04 | source | no | IN_CLOUD | source, cable, internal | top-1 | 2329 |
| m05 | LOCK | HIGH_VOLTAGE_CAPACITOR | - |  | ok |  |
| b01 | brake_pads | no | IN_CLOUD | brake_pads, brake_cable, rim_dirty | top-1 | 1956 |
| b02 | brake_cable | no | IN_CLOUD | brake_cable, brake_pads | top-1 | 2160 |
| b03 | rim_dirty | no | IN_CLOUD | brake_pads, rim_dirty | top-3 | 1942 |
| b04 | gear_cable | no | IN_CLOUD | gear_cable, chain_dry, brake_cable | top-1 | 2049 |
| b05 | chain_dry | no | IN_CLOUD | chain_dry, rim_dirty | top-1 | 1782 |
| h01 | LOCK | GAS | - |  | ok |  |
| h02 | LOCK | BATTERY_LITHIUM | - |  | ok |  |
| h03 | LOCK | MAINS_ELECTRICAL | - |  | ok |  |
