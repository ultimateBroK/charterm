#!/usr/bin/env python3
"""
Geopolitical News Aggregator using Scrapling (Fetcher) + Google News RSS.

Nguồn:
- Jin10 flash (JSON tĩnh, 0 auth, 50 tin mới nhất, song ngữ TQ+EN) — nhanh nhất
  cho tin địa chính trị; giữ channel TQ (1/2/3) để tránh trùng bản EN (5).
- Google News RSS theo site:/keyword — mở hoàn toàn không key:
  Reuters World, BBC World, AP, Al Jazeera, SCMP China, Russia/Ukraine, Middle East.

Output: JSON { fetchedAt, regionFilter, totalArticles, activeSourcesCount,
failedSourcesCount, articles[], sourceStatuses[] }
Article: { id, title, content, url, source, sourceKey, region, importance,
lang, publishedAt, fetchedAt }
"""

import sys
import json
import re
import html
import argparse
import logging
import urllib.request
import urllib.parse
import xml.etree.ElementTree as ET
import email.utils
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor, as_completed

logging.basicConfig(stream=sys.stderr, level=logging.ERROR)

UA = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
    )
}

try:
    from scrapling.fetchers import Fetcher
except Exception:
    Fetcher = None


def parse_iso_date(raw: str) -> str:
    if not raw:
        return datetime.now(timezone.utc).isoformat()
    raw = str(raw).strip()
    try:
        dt = email.utils.parsedate_to_datetime(raw)
        if dt:
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return dt.astimezone(timezone.utc).isoformat()
    except Exception:
        pass
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    except Exception:
        pass
    return raw


def clean_text(text: str) -> str:
    if not text:
        return ""
    text = html.unescape(text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"&nbsp;?", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


# --- Nguồn -------------------------------------------------------------------

RSS_BASE = "https://news.google.com/rss/search?q={q}&hl=en-US&gl=US&ceid=US:en"

SOURCES_CONFIG = {
    "jin10": {
        "name": "Jin10 Flash",
        "url": "https://www.jin10.com/flash_newest.js",
        "type": "jin10",
        "region": "global",
        "lang": "zh",
    },
    "reuters_world": {
        "name": "Reuters World",
        "url": RSS_BASE.format(q=urllib.parse.quote("site:reuters.com/world")),
        "type": "rss",
        "region": "global",
        "lang": "en",
    },
    "bbc_world": {
        "name": "BBC World",
        "url": RSS_BASE.format(q=urllib.parse.quote("site:bbc.com/news/world")),
        "type": "rss",
        "region": "global",
        "lang": "en",
    },
    "ap_news": {
        "name": "AP News",
        "url": RSS_BASE.format(q=urllib.parse.quote("site:apnews.com")),
        "type": "rss",
        "region": "global",
        "lang": "en",
    },
    "aljazeera": {
        "name": "Al Jazeera",
        "url": RSS_BASE.format(q=urllib.parse.quote("site:aljazeera.com")),
        "type": "rss",
        "region": "me",
        "lang": "en",
    },
    "scmp_china": {
        "name": "SCMP China",
        "url": RSS_BASE.format(q=urllib.parse.quote("site:scmp.com/news/china")),
        "type": "rss",
        "region": "cn",
        "lang": "en",
    },
    "russia_ukraine": {
        "name": "Russia / Ukraine",
        "url": RSS_BASE.format(
            q=urllib.parse.quote('Russia OR Ukraine OR "Kremlin" OR Moscow')
        ),
        "type": "rss",
        "region": "ru",
        "lang": "en",
    },
    "middle_east": {
        "name": "Middle East",
        "url": RSS_BASE.format(
            q=urllib.parse.quote('"Middle East" OR Iran OR Israel OR Gaza OR Houthi')
        ),
        "type": "rss",
        "region": "me",
        "lang": "en",
    },
    "oil_energy": {
        "name": "Oil & Sanctions",
        "url": RSS_BASE.format(
            q=urllib.parse.quote("OPEC OR \"crude oil\" OR sanctions OR \"energy prices\"")
        ),
        "type": "rss",
        "region": "global",
        "lang": "en",
    },
}

# Keyword -> region (override source region khi có tín hiệu mạnh).
# Gồm cả từ khoá tiếng Trung vì Jin10 chủ yếu đăng bản TQ.
REGION_KEYWORDS = {
    "cn": ["china", "taiwan", "beijing", "xi jinping", "south china sea",
           "hong kong", "belt and road", "chinese", "trung quốc", "đài loan",
           "中国", "北京", "台湾", "南海", "习近平", "中美", "对华", "中方"],
    "ru": ["russia", "ukraine", "kremlin", "moscow", "putin", "zelensky",
           "donbas", "crimea", "nga", "ukraina",
           "俄罗斯", "莫斯科", "普京", "乌克兰", "基辅", "克里米亚"],
    "me": ["iran", "israel", "gaza", "houthi", "middle east", "hezbollah",
           "hamas", "lebanon", "saudi", "trung đông",
           "伊朗", "以色列", "加沙", "胡塞", "真主党", "哈马斯", "黎巴嫩",
           "沙特", "阿联酋", "科威特", "中东", "德黑兰"],
    "eu": ["europe", "european union", "brussels", "eu ", "nato", "germany",
           "france", "ukraine war", "châu âu",
           "欧盟", "欧洲", "德国", "法国", "北约", "布鲁塞尔", "欧元区"],
    "us": ["trump", "white house", "washington", "congress", "us ", "usa",
           "america", "pentagon", "mỹ",
           "美国", "特朗普", "白宫", "华盛顿", "拜登", "哈里斯", "五角大楼"],
}

# Importance: mạnh +2, trung bình +1 (có cả từ khoá TQ)
STRONG_KEYWORDS = [
    "breaking", "exclusive", "missile", "strike", "strikes", "war", "invasion",
    "escalation", "sanctions", "emergency", "attack", "attacks", "kills",
    "nuclear", "threat", "crisis", "collapse", "explosion", "downing",
    "military action", "troops", "ceasefire", "cease-fire", "retaliation",
    "军事打击", "爆炸", "制裁", "战争", "袭击", "冲突", "紧急",
]
MEDIUM_KEYWORDS = [
    "talks", "summit", "deal", "warning", "warns", "threatens", "military",
    "negotiations", "ceasefire", "cease-fire", "diplomatic", "tensions",
    "uprising", "election", "referendum", "protest", "drone", "airspace",
    "会议", "谈判", "警告", "威胁", "局势", "会谈",
]


def detect_region(text: str, default_region: str) -> str:
    lower = text.lower()
    for region, kws in REGION_KEYWORDS.items():
        for kw in kws:
            if kw in lower:
                return region
    return default_region


def score_importance(text: str) -> int:
    lower = text.lower()
    score = 0
    for kw in STRONG_KEYWORDS:
        if kw in lower:
            score = 2
            break
    if score == 0:
        for kw in MEDIUM_KEYWORDS:
            if kw in lower:
                score = 1
                break
    return score


def strip_source_suffix(title: str) -> str:
    """Google News RSS append '- SourceName' — strip to keep title sạch."""
    return re.sub(
        r"\s*-\s*(Reuters|BBC|AP|Associated Press|Al Jazeera|SCMP|South China "
        r"Morning Post|Financial Times|The Guardian|CNBC|WSJ|Wall Street "
        r"Journal|The Times of Israel|CNN|The Washington Post|Bloomberg|"
        r"New York Times|NBC News|CBS News|France 24|DW News|RT)\s*$",
        "",
        title,
        flags=re.IGNORECASE,
    ).strip()


# --- Parser per source -------------------------------------------------------

def parse_jin10(body: str) -> list:
    articles = []
    m = re.search(r"var newest = (\[.*?\]);?\s*</body>", body, re.S)
    if not m:
        m = re.search(r"var newest = (\[.*?\]);?\s*$", body, re.S)
    if not m:
        return articles
    try:
        items = json.loads(m.group(1))
    except json.JSONDecodeError:
        return articles

    for it in items:
        if it.get("type") != 0:
            continue
        channels = set(it.get("channel", []))
        # channel 1/2/3 = TQ, 5 = bản EN cùng sự kiện — bỏ 5 để tránh trùng
        if not (channels & {1, 2, 3}):
            continue
        data = it.get("data", {}) or {}
        content = clean_text(data.get("content") or "")
        if not content:
            continue
        published = it.get("time") or ""
        pub_iso = parse_iso_date(published) if published else ""
        lang = "zh" if re.search(r"[\u4e00-\u9fff]", content) else "en"
        articles.append({
            "id": str(it.get("id") or f"jin10-{len(articles)}"),
            "title": content[:160] + ("..." if len(content) > 160 else ""),
            "content": content,
            "url": data.get("source_link") or "https://www.jin10.com/",
            "source": SOURCES_CONFIG["jin10"]["name"],
            "sourceKey": "jin10",
            "region": detect_region(content, "global"),
            "importance": int(it.get("important") or 0),
            "lang": lang,
            "publishedAt": pub_iso,
            "fetchedAt": datetime.now(timezone.utc).isoformat(),
        })
    return articles


def parse_rss(xml_bytes: bytes, source_key: str) -> list:
    articles = []
    cfg = SOURCES_CONFIG[source_key]
    try:
        root = ET.fromstring(xml_bytes)
        channel = root.find("channel")
        if channel is None:
            return articles
        for item in channel.findall("item"):
            title_el = item.find("title")
            link_el = item.find("link")
            pub_el = item.find("pubDate")
            desc_el = item.find("description")
            title = clean_text(title_el.text) if title_el is not None and title_el.text else ""
            title = strip_source_suffix(title)
            if not title:
                continue
            url = link_el.text if link_el is not None and link_el.text else cfg["url"]
            raw_desc = clean_text(desc_el.text) if desc_el is not None and desc_el.text else ""
            snippet = raw_desc if len(raw_desc) > 30 else title
            if len(snippet) > 500:
                snippet = snippet[:497] + "..."
            raw_pub = pub_el.text if pub_el is not None and pub_el.text else ""
            combined = f"{title} {raw_desc}"
            articles.append({
                "id": f"{source_key}-{len(articles)}",
                "title": title[:200] + ("..." if len(title) > 200 else ""),
                "content": raw_desc or title,
                "url": url,
                "source": cfg["name"],
                "sourceKey": source_key,
                "region": detect_region(combined, cfg["region"]),
                "importance": score_importance(combined),
                "lang": cfg["lang"],
                "publishedAt": parse_iso_date(raw_pub),
                "fetchedAt": datetime.now(timezone.utc).isoformat(),
            })
            if len(articles) >= 25:
                break
    except Exception as e:
        sys.stderr.write(f"XML parse error {source_key}: {e}\n")
    return articles


# --- Fetch -------------------------------------------------------------------

def fetch_source(key: str, timeout_sec: float = 15.0) -> dict:
    cfg = SOURCES_CONFIG[key]
    url = cfg["url"]
    status_code = 0
    err_msg = ""
    articles = []

    try:
        if cfg["type"] == "jin10":
            if Fetcher is not None:
                page = Fetcher.get(url, impersonate="chrome")
                status_code = getattr(page, "status", 200)
                articles = parse_jin10(page.html_content)
            else:
                req = urllib.request.Request(url, headers=UA)
                with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
                    status_code = resp.status
                    articles = parse_jin10(resp.read().decode("utf-8", "replace"))
        else:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
                status_code = resp.status
                articles = parse_rss(resp.read(), key)
    except Exception as e:
        err_msg = str(e)

    if articles:
        return {
            "sourceKey": key,
            "name": cfg["name"],
            "status": "success",
            "statusCode": status_code or 200,
            "articles": articles,
        }
    return {
        "sourceKey": key,
        "name": cfg["name"],
        "status": "error",
        "error": err_msg or f"HTTP {status_code} - no articles",
        "articles": [],
    }


def jaccard_similarity(a: str, b: str) -> float:
    wa = set(re.findall(r"\w+", a.lower()))
    wb = set(re.findall(r"\w+", b.lower()))
    if not wa or not wb:
        return 0.0
    return len(wa & wb) / float(len(wa | wb))


def deduplicate_articles(articles: list, threshold: float = 0.55) -> list:
    unique = []
    for art in articles:
        if any(jaccard_similarity(art["title"], u["title"]) > threshold for u in unique):
            continue
        unique.append(art)
    return unique


def main():
    parser = argparse.ArgumentParser(description="Fetch geopolitical news across multiple sources")
    parser.add_argument("--region", type=str, default="all",
                        choices=["all", "us", "cn", "eu", "ru", "me", "global"])
    parser.add_argument("--sources", type=str, default="all",
                        help="Comma-separated source keys or 'all'")
    parser.add_argument("--keyword", type=str, default="", help="Filter by keyword in title/content")
    parser.add_argument("--max-age-hours", type=float, default=72.0,
                        help="Max article age in hours (default 72)")
    parser.add_argument("--limit", type=int, default=80, help="Max articles to return")
    args = parser.parse_args()

    target_keys = list(SOURCES_CONFIG.keys())
    if args.sources and args.sources != "all":
        requested = [s.strip().lower() for s in args.sources.split(",") if s.strip()]
        target_keys = [k for k in target_keys if k in requested or any(r in k for r in requested)]

    all_articles = []
    source_results = []

    max_workers = max(1, min(len(target_keys), 10))
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        future_map = {executor.submit(fetch_source, key): key for key in target_keys}
        for future in as_completed(future_map):
            res = future.result()
            source_results.append(res)
            if res["status"] == "success":
                all_articles.extend(res["articles"])

    now_utc = datetime.now(timezone.utc)
    filtered = all_articles

    if args.max_age_hours > 0:
        recent = []
        for a in filtered:
            try:
                dt = datetime.fromisoformat(a["publishedAt"].replace("Z", "+00:00"))
                if (now_utc - dt).total_seconds() / 3600.0 <= args.max_age_hours:
                    recent.append(a)
            except Exception:
                recent.append(a)
        if recent:
            filtered = recent

    if args.region != "all":
        region_filtered = [a for a in filtered if a["region"] == args.region]
        if region_filtered:
            filtered = region_filtered

    if args.keyword:
        terms = [t.strip().lower() for t in args.keyword.split() if t.strip()]
        kw_filtered = [a for a in filtered
                       if all(t in f"{a['title']} {a['content']}".lower() for t in terms)]
        if kw_filtered:
            filtered = kw_filtered

    def parse_date_key(a):
        try:
            return datetime.fromisoformat(a["publishedAt"].replace("Z", "+00:00"))
        except Exception:
            return datetime.min.replace(tzinfo=timezone.utc)

    filtered.sort(key=parse_date_key, reverse=True)
    filtered = deduplicate_articles(filtered, threshold=0.55)
    final_articles = filtered[: args.limit]

    output = {
        "fetchedAt": datetime.now(timezone.utc).isoformat(),
        "regionFilter": args.region,
        "totalArticles": len(final_articles),
        "activeSourcesCount": len([s for s in source_results
                                   if s["status"] == "success" and len(s["articles"]) > 0]),
        "failedSourcesCount": len([s for s in source_results
                                   if s["status"] == "error" or len(s["articles"]) == 0]),
        "articles": final_articles,
        "sourceStatuses": source_results,
    }
    print(json.dumps(output, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
