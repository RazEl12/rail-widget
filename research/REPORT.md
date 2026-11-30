# Israel Railways real-time data: research report

Checked on 2026-11-30. Each claim is marked with how it was checked:

- **VERIFIED-LIVE**: I sent a real request and saw the response.
- **VERIFIED-SOURCE**: I read working code or documentation, but sent no request.
- **NOT VERIFIED**: I could not confirm it.
- **ASSESSMENT**: my own judgement.

## 1. Comparison

| Source | Type | Access | Schedule | Real-time delay / ETA | Platform | GPS location | Status today |
|---|---|---|---|---|---|---|---|
| **Open Bus Stride API** (Hasadna) | Unofficial, open, documented ([docs](https://open-bus-stride-api.hasadna.org.il/docs)) | None. Public HTTPS GET with JSON responses | Yes. Mirrors MOT GTFS, including Israel Railways (operator_ref 2) | Indirect only. Stores GPS points, not the SIRI ETA field; delay must be estimated | No | **Yes**, about every minute, about 5–8 min behind the train | **VERIFIED-LIVE**. 71 trains reported positions in the last 15 min |
| **MOT SIRI-SM** (moran.mot.gov.il) | Official | Registration with MOT: an access `Key` plus an **allow-listed fixed IP** | No (real-time only) | **Yes**: `ExpectedArrivalTime`, `AimedArrivalTime`, `ArrivalStatus` | **Yes**: `ArrivalPlatformName` | Yes: `VehicleLocation` | Fields **VERIFIED-SOURCE** (production code of better-rail). Endpoint and registration **NOT VERIFIED** (I have no key or allow-listed IP; gov.il did not resolve from my sandbox) |
| **Israel Railways website API** (rail-api.rail.co.il) | Undocumented, internal | `ocp-apim-subscription-key` header (key bundled in rail.co.il JS), browser User-Agent, reportedly geo-fenced to Israel | Yes | Yes (`etaDiffTimes[].difMin` per sh0oki client) | Yes (`originPlatform`/`destPlatform`) | No (station-level position only) | **NOT VERIFIED-LIVE**. My sandbox was not allowed to call it with the scraped key. Code exists in [sh0oki/israel-rail-api](https://github.com/sh0oki/israel-rail-api) |
| **MOT GTFS** | Official, open | None. A single zip file | **Yes**, all rail trips for about 30 days | No | No | No | **VERIFIED-LIVE**. Downloaded it: 70 stations, 1,403 rail trips |
| hasadna/israel-rail-api | — | — | — | — | — | — | **Does not exist** (HTTP 404) |
| Moovit | Commercial | Paid contract through their helpdesk; no self-service sign-up | — | — | — | — | Not usable for this project |

## 2. Recommendation

For an app that **works today, with no registration: Open Bus Stride API.**
- **VERIFIED-LIVE**: live GPS for every running train, plus the full timetable and station boards. No key is needed.
- **Its limits:**
  - Data is about 5–8 minutes old.
  - It has no official ETA field, so delays are estimated by comparing GPS times with the timetable.
  - It has no platform data.

For **accurate delays, ETAs and platforms: MOT SIRI-SM directly.** This is the long-term official route.
- It requires registering with the Ministry and running the client from a fixed IP that MOT allow-lists.
- **VERIFIED-SOURCE**: the Better Rail app does exactly this (`apps/api/src/siri/client.ts`). Its comment says: *"SIRI-Lite (plain HTTP GET) gated by an IP allow-list + Key"*.

**Not recommended: the rail.co.il internal API.**
- It is undocumented, and the key is lifted from the website.
- In 2025 Israel Railways [sued the Better Rail developers](https://www.ice.co.il/auto/news/article/1129609) over pulling data from its servers.
- ASSESSMENT: real legal and stability risk.

## 3. Getting access

**Stride (works now):** nothing to do. Base URL: `https://open-bus-stride-api.hasadna.org.il`. Interactive docs are at `/docs`.

**MOT SIRI-SM (official):**
- The official page is https://www.gov.il/he/departments/general/real_time_information_siri (referenced by the [Hasadna wiki](https://github.com/hasadna/open-bus/wiki/Bus-Real-Time-(SIRI)-Data-Documentation)). Archived copy: https://web.archive.org/web/20190421212334/https://www.gov.il/he/Departments/General/real_time_information_siri. **NOT VERIFIED**: I could not load either page from my sandbox.
- **VERIFIED-SOURCE** (better-rail code):
  - Request format: `GET {SIRI_URL}/json?Key={KEY}&MonitoringRef={stopCode1,stopCode2,...}&PreviewInterval={...}`, on host `moran.mot.gov.il`.
  - Only one parameter may carry multiple comma-separated values.
  - Errors come back inside `Siri.ServiceDelivery.StopMonitoringDelivery.ErrorCondition`, not as HTTP status codes.
  - The server's certificate chain is missing its intermediate certificate.
  - The exact `SIRI_URL` path is a secret in that repo and is **NOT VERIFIED**.
- **SOAP vs JSON:** better-rail uses the SIRI-Lite JSON GET form, not SOAP. WSDL/XSD files: **NOT VERIFIED**. The ICD PDF ("SIRI SM v2.8") was not reachable from my sandbox.
- **Registration steps and contact address: NOT VERIFIED.** ptsupport@mot.gov.il appears on an OSM wiki page as the contact for stop data. Ask the Ministry through the gov.il page.

## 4. Working Python example (VERIFIED-LIVE)

`research/rail_live.py` uses only the Python standard library:

```bash
python3 research/rail_live.py live          # every train with a fresh GPS position
python3 research/rail_live.py board 17038   # trains at a station (GTFS stop_code)
```

## 5. Real output, 2026-11-30 about 10:10 local

`live`:
```
71 trains reported a position in the last 15 minutes

ride 2026-11-30-240     רחובות-רחובות<->בנימינה-בנימינה גבעת עדה
   GPS 31.91118,34.81015  speed 28 km/h  453m from רחובות  delay ~2 min  (data 6 min old)
ride 2026-11-30-908     ראשונים-ראשון לציון<->לוד-לוד
   GPS 31.94895,34.80268  speed 0 km/h  6m from ראשונים  delay ~6 min  (data 6 min old)
ride 2026-11-30-111     נהריה-נהריה<->מודיעין מרכז-מודיעין מכבים רעות
   GPS 32.86106,35.09003  speed 130 km/h  3625m from קרית מוצקין  delay: n/a (between stations)  (data 6 min old)
```

`board 17038` (Tel Aviv Merkaz):
```
  10:18  נתניה-נתניה<->ירושלים/יצחק נבון-ירושלים                 live: 40m from בית יהושע, delay ~1 min
  10:23  בנימינה-בנימינה גבעת עדה<->אשקלון-אשקלון                live: 170m from נתניה, delay ~3 min
  10:57  נהריה-נהריה<->מודיעין מרכז-מודיעין מכבים רעות           live: 467m from חיפה מרכז, delay ~13 min
```

Raw Stride record (`/siri_vehicle_locations/list`), trimmed:
```json
{"recorded_at_time":"2026-11-30T07:56:19+00:00","lat":32.83005,"lon":34.98276,"velocity":0,
 "distance_from_journey_start":26420,"siri_route__operator_ref":2,"siri_route__line_ref":30075,
 "siri_ride__journey_ref":"2026-11-30-27","siri_ride__scheduled_start_time":"2026-11-30T06:30:00+00:00",
 "siri_ride__vehicle_ref":"27"}
```

**Train number:**
- **VERIFIED-SOURCE:** for rail, MOT SIRI puts the train number in `DatedVehicleJourneyRef` and mirrors it in `PublishedLineName` (better-rail `apps/api/src/siri/correlate.ts`: *"Rail visits put the train number in DatedVehicleJourneyRef (and mirror it in PublishedLineName)"*).
- **ASSESSMENT:** Stride's `journey_ref` (`2026-11-30-27`) looks like `DataFrameRef-DatedVehicleJourneyRef`, which would make `27` the train number. Not confirmed in Stride's own code.

**Caveat on delay estimates:** they come from a heuristic match between a GPS point and the timetable. In one run, a row showed `delay ~64 min` at Ofakim. Treat estimates above about 30 minutes as probably a wrong ride match, not a real delay.

## 6. A specific station

1. **Find the station code.** Use the station's GTFS `stop_code` (17000–17123 for rail; for example 17038 is Tel Aviv Merkaz and 17080 is Kiryat Gat). Look it up with `GET /gtfs_stops/list?code=17038&date_from=YYYY-MM-DD&date_to=YYYY-MM-DD`.
2. **Get scheduled arrivals and departures:**
   - Call `GET /gtfs_ride_stops/list?gtfs_stop__code=17038&gtfs_stop__date_from=D&gtfs_stop__date_to=D&gtfs_route__operator_refs=2&arrival_time_from=...&arrival_time_to=...`.
   - Both `arrival_time_from` and `arrival_time_to` are required. Without them the API returns HTTP 400 (VERIFIED-LIVE).
3. **Add live state:**
   - Match each scheduled ride to `siri_vehicle_locations` by `line_ref` plus scheduled start time, as `rail_live.py` does.
   - With MOT SIRI directly, you instead send `MonitoringRef=17038` and get `ExpectedArrivalTime` and `ArrivalPlatformName` per train (VERIFIED-SOURCE).

## 7. Polling, rate limits, restrictions

- **Stride:**
  - VERIFIED-LIVE: new SIRI snapshots arrive once a minute, and loading each one takes another few minutes.
  - NOT VERIFIED: I found no documented rate limit.
  - ASSESSMENT: it is a volunteer-run service. Poll no more than once a minute and cache results; queries can take 10–60 seconds.
- **MOT SIRI:**
  - VERIFIED-SOURCE: better-rail polls every 30 seconds by default (`SIRI_POLL_SECONDS`, 30), backs off on errors, and sends a limited batch of stops per request.
  - NOT VERIFIED: official limits and terms.
- **GTFS:** rebuilt nightly. Download it at most once a day.
- **rail.co.il API:** no published terms.
  - VERIFIED-SOURCE: better-rail's README says it is geo-fenced and that requests need a User-Agent.
  - The 2025 lawsuit (above) is a risk.

## 8. Limits on real-time GPS

- Train GPS comes only from the **MOT SIRI** feed. It is available directly from MOT with a key, or about 5–8 min delayed through Stride.
- Positions are reported about once a minute, with a few metres of noise. Some trains appear with no matching timetable entry (for example ride `8632` in the run above).
- The rail.co.il API reports position only at station level.
- Delays from Stride GPS are estimates. They are reliable only when the train stands at a station.
- Negative values mean the train is waiting at its origin before departure; the script suppresses these.

## Sources

- Open Bus Stride API docs: https://open-bus-stride-api.hasadna.org.il/docs. Pipeline: https://github.com/hasadna/open-bus-pipelines/blob/main/STRIDE.md
- Hasadna SIRI wiki: https://github.com/hasadna/open-bus/wiki/Bus-Real-Time-(SIRI)-Data-Documentation
- Better Rail monorepo (SIRI client, rail API client): https://github.com/better-rail/app. Files read: `apps/api/src/siri/client.ts`, `apps/api/src/config.ts`, `apps/api/src/siri/poller-do.ts`
- sh0oki/israel-rail-api: https://github.com/sh0oki/israel-rail-api
- Old (2018) unofficial API notes: https://github.com/hasadna/OpenTrainCommunity/wiki/Unofficial-API-Documentation-for-Israel-Railways-API
- MOT GTFS: https://gtfs.mot.gov.il/gtfsfiles/israel-public-transportation.zip. Spec: https://www.gov.il/BlobFolder/generalpage/gtfs_general_transit_feed_specifications/he/Gtfs_Documentation_v4.pdf. Mobility Database entry: https://mobilitydatabase.org/feeds/gtfs/mdb-2519
- Moovit Transit APIs (commercial): https://moovit.com/maas-solutions/transit-apis/
- Better Rail lawsuit coverage: https://www.ice.co.il/auto/news/article/1129609
