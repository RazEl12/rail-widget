#!/usr/bin/env python3
"""
Live Israel Railways data from the Open Bus Stride API (Hasadna).
Public, no key. Stride stores the Ministry of Transport GTFS (schedule) and SIRI (real-time) feeds.

Usage:
  python3 rail_live.py board 17038          # trains at a station (GTFS stop_code), next 60 min, with live position
  python3 rail_live.py live                 # every train that reported a GPS position in the last 15 min

Limitations (verified 2026-11-30):
  - Real-time data lags ~5-8 minutes behind the train (Stride loads one SIRI snapshot per minute).
  - Stride keeps GPS positions, not the SIRI ExpectedArrivalTime field. The delay printed here is an
    ESTIMATE: GPS time at a station compared with that station's scheduled time.
"""
import json
import math
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

BASE = "https://open-bus-stride-api.hasadna.org.il"
RAIL = 2  # operator_ref of Israel Railways
IL = ZoneInfo("Asia/Jerusalem")


def get(path, **params):
    url = f"{BASE}{path}?{urllib.parse.urlencode(params)}"
    with urllib.request.urlopen(url, timeout=120) as r:
        return json.load(r)


def iso(dt):
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse(ts):
    return datetime.fromisoformat(ts)


def local(ts):
    return parse(ts).astimezone(IL).strftime("%H:%M")


def dist_m(lat1, lon1, lat2, lon2):
    k = math.pi / 180
    x = (lon2 - lon1) * k * math.cos((lat1 + lat2) / 2 * k)
    y = (lat2 - lat1) * k
    return 6371000 * math.hypot(x, y)


def live_positions(minutes=15):
    """Latest GPS point per rail ride over the last `minutes`."""
    now = datetime.now(timezone.utc)
    rows = get(
        "/siri_vehicle_locations/list",
        siri_routes__operator_ref=RAIL,
        recorded_at_time_from=iso(now - timedelta(minutes=minutes)),
        order_by="recorded_at_time desc",
        limit=2000,
    )
    latest = {}
    for v in rows:
        latest.setdefault(v["siri_ride__id"], v)
    return list(latest.values())


def ride_schedule(line_ref, start_utc):
    """GTFS stops (with scheduled times) of the ride on `line_ref` that starts at `start_utc`."""
    day = start_utc.astimezone(IL).date().isoformat()
    stops = get(
        "/gtfs_ride_stops/list",
        gtfs_route__line_refs=line_ref,
        gtfs_route__date_from=day,
        gtfs_route__date_to=day,
        arrival_time_from=iso(start_utc - timedelta(minutes=1)),
        arrival_time_to=iso(start_utc + timedelta(hours=5)),
        limit=500,
    )
    # Several rides share a line_ref; keep the one whose first stop departs at start_utc.
    rides = {}
    for s in stops:
        rides.setdefault(s["gtfs_ride_id"], []).append(s)
    for ride in rides.values():
        ride.sort(key=lambda s: s["stop_sequence"])
        if abs((parse(ride[0]["departure_time"]) - start_utc).total_seconds()) < 120:
            return ride
    return None


def estimate(v):
    """Where is this train and how late is it, from its GPS point and its timetable."""
    sched = ride_schedule(v["siri_route__line_ref"], parse(v["siri_ride__scheduled_start_time"]))
    if not sched:
        return None
    near = min(sched, key=lambda s: dist_m(v["lat"], v["lon"], s["gtfs_stop__lat"], s["gtfs_stop__lon"]))
    d = dist_m(v["lat"], v["lon"], near["gtfs_stop__lat"], near["gtfs_stop__lon"])
    delay = None
    if d < 500:  # at (or next to) a station: compare GPS time with the scheduled time there
        delay = round((parse(v["recorded_at_time"]) - parse(near["departure_time"])).total_seconds() / 60)
        if near is sched[0] and delay < 0:
            delay = None  # standing at the origin before its departure time: not early, just waiting
        if near is sched[-1] and delay is not None and delay > 0:
            delay = None  # standing at the terminus after arriving: the "delay" would just keep growing
    return {"sched": sched, "near": near, "near_m": round(d), "delay_min": delay}


def cmd_live():
    now = datetime.now(timezone.utc)
    trains = live_positions()
    print(f"{len(trains)} trains reported a position in the last 15 minutes\n")
    for v in trains[:15]:
        age = round((now - parse(v["recorded_at_time"])).total_seconds() / 60)
        e = estimate(v)
        where = f"{e['near_m']}m from {e['near']['gtfs_stop__name']}" if e else "schedule not matched"
        if e and e["delay_min"] is not None:
            delay = f"delay ~{e['delay_min']} min"
        elif e and e["near_m"] < 500:
            delay = "at origin/terminus"
        else:
            delay = "delay: n/a (between stations)"
        route = e["sched"][0]["gtfs_route__route_long_name"] if e else ""
        print(
            f"ride {v['siri_ride__journey_ref']:<18} {route}\n"
            f"   GPS {v['lat']:.5f},{v['lon']:.5f}  speed {v['velocity']} km/h  {where}  {delay}  (data {age} min old)"
        )


def cmd_board(stop_code, minutes=60):
    now = datetime.now(timezone.utc)
    day = now.astimezone(IL).date().isoformat()
    rows = get(
        "/gtfs_ride_stops/list",
        gtfs_stop__code=stop_code,
        gtfs_stop__date_from=day,
        gtfs_stop__date_to=day,
        gtfs_route__operator_refs=RAIL,
        arrival_time_from=iso(now - timedelta(minutes=10)),
        arrival_time_to=iso(now + timedelta(minutes=minutes)),
        order_by="arrival_time asc",
        limit=100,
    )
    if not rows:
        print("No trains (check the stop code: GTFS stops.txt stop_code, e.g. 17038 = Tel Aviv Merkaz)")
        return
    print(f"Trains at {rows[0]['gtfs_stop__name']} ({stop_code}), {local(iso(now))} local\n")
    live = {(v["siri_route__line_ref"]): v for v in live_positions()}
    for r in rows:
        v = live.get(r["gtfs_route__line_ref"])
        status = "no live data"
        if v:
            e = estimate(v)
            if e and e["sched"][0]["gtfs_ride_id"] == r["gtfs_ride_id"]:
                d = f", delay ~{e['delay_min']} min" if e["delay_min"] is not None else ""
                status = f"live: {e['near_m']}m from {e['near']['gtfs_stop__name']}{d}"
        print(f"  {local(r['arrival_time'])}  {r['gtfs_route__route_long_name']:<55} {status}")


if __name__ == "__main__":
    if len(sys.argv) >= 3 and sys.argv[1] == "board":
        cmd_board(int(sys.argv[2]))
    elif len(sys.argv) >= 2 and sys.argv[1] == "live":
        cmd_live()
    else:
        print(__doc__)
