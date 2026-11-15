#!/usr/bin/env python3
import argparse
import json
import sys
import re
from datetime import datetime, timezone

try:
    from scrapling import Fetcher
except ImportError:
    print(json.dumps({"error": "scrapling package not installed"}))
    sys.exit(1)

MONTHS = {
    "Jan": 1, "Feb": 2, "Mar": 3, "Apr": 4, "May": 5, "Jun": 6,
    "Jul": 7, "Aug": 8, "Sep": 9, "Oct": 10, "Nov": 11, "Dec": 12
}

def parse_ff_datetime(date_str, time_str, now):
    """
    date_str: 'Mon Jul 27'
    time_str: '3:00pm' or '6:50am' or 'All Day' or 'Tentative' or ''
    FF is forced to UTC via the fftimezone cookie.
    """
    if not date_str:
        return datetime.now(timezone.utc).isoformat()
    
    parts = date_str.strip().split()
    if len(parts) < 2:
        return datetime.now(timezone.utc).isoformat()
    
    month_name = parts[-2] if len(parts) >= 2 else parts[0]
    day_num = parts[-1]
    
    month = MONTHS.get(month_name, 1)
    try:
        day = int(re.sub(r'\D', '', day_num))
    except ValueError:
        day = 1
        
    year = now.year
    if month - now.month >= 6:
        year -= 1
    elif now.month - month >= 6:
        year += 1
    
    # Parse time
    hour = 0
    minute = 0
    
    if time_str:
        t_clean = time_str.strip().lower()
        match = re.match(r'^(\d{1,2}):(\d{2})(am|pm)$', t_clean)
        if match:
            h = int(match.group(1))
            m = int(match.group(2))
            ampm = match.group(3)
            if ampm == "pm" and h < 12:
                h += 12
            elif ampm == "am" and h == 12:
                h = 0
            hour = h
            minute = m
            
    # FF is forced to UTC via the fftimezone cookie, so no offset conversion is needed.
    try:
        dt_utc = datetime(year, month, day, hour, minute, tzinfo=timezone.utc)
        return dt_utc.strftime("%Y-%m-%dT%H:%M:%S.000Z")
    except Exception:
        return datetime.now(timezone.utc).isoformat()

def parse_ref_date(ref_date_str):
    if not ref_date_str:
        return datetime.now(timezone.utc)
    try:
        return datetime.strptime(ref_date_str.strip()[:10], "%Y-%m-%d").replace(tzinfo=timezone.utc)
    except Exception:
        return datetime.now(timezone.utc)

def fetch_calendar(week_param=None, ref_date_str=None):
    url = "https://www.forexfactory.com/calendar"
    if week_param:
        url = f"{url}?week={week_param.strip()}"
    try:
        res = Fetcher.get(
            url,
            timeout=8,
            retries=2,
            retry_delay=1,
            cookies={"fftimezone": "UTC", "ffdstonoff": "0"},
        )
    except Exception as e:
        return {"error": f"Failed to fetch Forex Factory: {str(e)}"}
        
    if res.status != 200:
        return {"error": f"Forex Factory HTTP {res.status}"}
        
    rows = res.css(".calendar__row")
    events = []
    cur_date = ""
    cur_time = ""
    now = parse_ref_date(ref_date_str)
    
    for r in rows:
        # Check date cell
        date_spans = r.css(".calendar__date span::text").getall()
        if date_spans:
            d_str = " ".join([s.strip() for s in date_spans if s.strip()]).strip()
            if d_str:
                if d_str != cur_date:
                    cur_time = ""
                cur_date = d_str
                
        time_text = r.css(".calendar__time::text").get()
        if time_text and time_text.strip():
            cur_time = time_text.strip()
            
        title_el = r.css(".calendar__event-title::text").get()
        if not title_el or not title_el.strip():
            continue
            
        title = title_el.strip()
        currency = (r.css(".calendar__currency::text").get() or "").strip().upper()
        
        impact_cls = r.css(".calendar__impact span::attr(class)").get() or ""
        if "impact-red" in impact_cls:
            impact = "high"
        elif "impact-ora" in impact_cls:
            impact = "medium"
        elif "impact-yel" in impact_cls:
            impact = "low"
        else:
            impact = "holiday"
            
        act_texts = r.css(".calendar__actual span::text, .calendar__actual::text").getall()
        actual = " ".join([t.strip() for t in act_texts if t.strip()]).strip() or None
        
        fcst_texts = r.css(".calendar__forecast span::text, .calendar__forecast::text").getall()
        forecast = " ".join([t.strip() for t in fcst_texts if t.strip()]).strip() or None
        
        prev_texts = r.css(".calendar__previous span::text, .calendar__previous::text").getall()
        previous = " ".join([t.strip() for t in prev_texts if t.strip()]).strip() or None
        
        iso_at = parse_ff_datetime(cur_date, cur_time, now)
        
        events.append({
            "title": title,
            "currency": currency,
            "at": iso_at,
            "impact": impact,
            "forecast": forecast,
            "previous": previous,
            "actual": actual
        })
        
    events.sort(key=lambda x: x["at"])
    times = [e["at"] for e in events]
    
    return {
        "source": "forexfactory",
        "fetchedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z"),
        "cached": False,
        "from": times[0] if times else datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z"),
        "to": times[-1] if times else datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z"),
        "events": events,
        "totalRaw": len(events)
    }

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Fetch Forex Factory economic calendar")
    parser.add_argument("--week", default=None, help="FF week query param e.g. nov8.2026")
    parser.add_argument("--ref-date", default=None, help="Reference date YYYY-MM-DD for year resolution")
    args = parser.parse_args()
    data = fetch_calendar(week_param=args.week, ref_date_str=args.ref_date)
    print(json.dumps(data))
