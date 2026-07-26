#!/usr/bin/env python3
"""
Forex & Commodity News / Technical Analysis Scraper using Scrapling.
Fetches articles from 13 forex portals, extracts titles, URLs, snippets, dates, and sentiment signals.
"""

import sys
import os
import json
import argparse
import logging
import re
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor, as_completed

logging.basicConfig(stream=sys.stderr, level=logging.ERROR)

try:
    from scrapling import Fetcher, StealthyFetcher
    Fetcher.configure(headers={
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
    })
except Exception:
    Fetcher = None
    StealthyFetcher = None

SOURCES_CONFIG = {
    "kitco": {
        "name": "Kitco News",
        "url": "https://www.kitco.com/news",
        "category": "fundamental",
        "default_symbol": "XAUUSD"
    },
    "markets_com": {
        "name": "Markets.com",
        "url": "https://www.markets.com/news",
        "category": "fundamental",
        "default_symbol": "FOREX"
    },
    "forex_com": {
        "name": "Forex.com",
        "url": "https://www.forex.com/en-sg/news-and-analysis/",
        "category": "technical",
        "default_symbol": "FOREX"
    },
    "crux_investor": {
        "name": "Crux Investor",
        "url": "https://www.cruxinvestor.com/articles",
        "category": "fundamental",
        "default_symbol": "XAUUSD"
    },
    "roboforex": {
        "name": "RoboForex Analytics",
        "url": "https://roboforex.com/beginners/analytics/forex-forecast/",
        "category": "technical",
        "default_symbol": "FOREX"
    },
    "dukascopy_fundamental": {
        "name": "Dukascopy Fundamental",
        "url": "https://www.dukascopy.com/swiss/english/marketwatch/market-news/Fundamental-Analysis/",
        "category": "fundamental",
        "default_symbol": "FOREX"
    },
    "dukascopy_technical": {
        "name": "Dukascopy Technical",
        "url": "https://www.dukascopy.com/swiss/english/marketwatch/market-news/Technical-Analysis/",
        "category": "technical",
        "default_symbol": "FOREX"
    },
    "tradingkey": {
        "name": "TradingKey",
        "url": "https://www.tradingkey.com/news/commodities",
        "category": "fundamental",
        "default_symbol": "XAUUSD"
    },
    "litefinance": {
        "name": "LiteFinance Blog",
        "url": "https://www.litefinance.org/blog/",
        "category": "technical",
        "default_symbol": "FOREX"
    },
    "fxleaders": {
        "name": "FX Leaders",
        "url": "https://www.fxleaders.com/news/",
        "category": "technical",
        "default_symbol": "FOREX"
    },
    "dailyforex": {
        "name": "DailyForex Technical",
        "url": "https://www.dailyforex.com/forex-technical-analysis/page-1",
        "category": "technical",
        "default_symbol": "FOREX"
    },
    "investing_xauusd": {
        "name": "Investing.com XAU/USD",
        "url": "https://www.investing.com/currencies/xau-usd-news",
        "category": "fundamental",
        "default_symbol": "XAUUSD"
    },
    "economies_gold": {
        "name": "Economies.com Gold",
        "url": "https://www.economies.com/commodities/gold-analysis",
        "category": "technical",
        "default_symbol": "XAUUSD"
    }
}

SKIP_TITLE_WORDS = [
    'home', 'login', 'register', 'contact', 'privacy', 'terms', 'cookies', 'about us', 
    'read more', 'all news', 'sign in', 'forum', 'buy/sell', 'all metal quotes', 
    'converter', 'indices futures', 'crypto analysis', 'commodity rates', 'podcast', 'menu'
]

def detect_symbol(text: str, default_symbol: str) -> str:
    upper = text.upper()
    if "XAU" in upper or "GOLD" in upper or "VÀNG" in upper:
        return "XAUUSD"
    if "EURUSD" in upper or "EUR/USD" in upper or "EURO" in upper:
        return "EURUSD"
    if "GBPUSD" in upper or "GBP/USD" in upper or "STERLING" in upper or "CABLE" in upper:
        return "GBPUSD"
    if "USDJPY" in upper or "USD/JPY" in upper or "YEN" in upper:
        return "USDJPY"
    if "BTC" in upper or "BITCOIN" in upper:
        return "BTCUSD"
    if "OIL" in upper or "CRUDE" in upper or "WTI" in upper:
        return "WTIUSD"
    return default_symbol

def clean_text(text: str) -> str:
    if not text:
        return ""
    text = re.sub(r'<[^>]+>', ' ', text)
    text = re.sub(r'\s+', ' ', text)
    return text.strip()

def parse_articles(html_text: str, base_url: str, source_key: str) -> list:
    articles = []
    cfg = SOURCES_CONFIG[source_key]
    
    link_pattern = re.compile(r'<a\s+[^>]*href=["\']([^"\']+)["\'][^>]*>(.*?)</a>', re.IGNORECASE | re.DOTALL)
    seen_titles = set()
    seen_urls = set()
    
    for match in link_pattern.finditer(html_text):
        href, content = match.groups()
        title = clean_text(content)
        
        words = title.split()
        if len(words) < 3 or len(title) > 220:
            continue
            
        title_lower = title.lower()
        if any(skip in title_lower for skip in SKIP_TITLE_WORDS):
            continue
            
        if href.startswith('/'):
            domain_match = re.match(r'https?://[^/]+', base_url)
            full_url = (domain_match.group(0) + href) if domain_match else (base_url + href)
        elif href.startswith('http'):
            full_url = href
        else:
            continue

        if full_url in seen_urls or title_lower in seen_titles:
            continue
            
        seen_urls.add(full_url)
        seen_titles.add(title_lower)
        
        symbol = detect_symbol(title, cfg['default_symbol'])
        
        articles.append({
            "title": title,
            "url": full_url,
            "source": cfg['name'],
            "sourceKey": source_key,
            "category": cfg['category'],
            "symbol": symbol,
            "snippet": title,
            "fetchedAt": datetime.now(timezone.utc).isoformat()
        })
        
        if len(articles) >= 10:
            break
            
    return articles

def fetch_source(key: str, timeout_sec: float = 6.0) -> dict:
    cfg = SOURCES_CONFIG[key]
    url = cfg['url']
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
    }
    
    html_text = ""
    status_code = 0
    err_msg = ""

    try:
        if Fetcher is not None:
            fetcher = Fetcher()
            res = fetcher.get(url, timeout=timeout_sec)
            html_text = res.text if hasattr(res, 'text') else str(res)
            status_code = getattr(res, 'status', 200)
        else:
            import urllib.request
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
                html_text = resp.read().decode('utf-8', errors='ignore')
                status_code = resp.status
    except Exception as e:
        err_msg = str(e)
        if StealthyFetcher is not None:
            try:
                sfetcher = StealthyFetcher()
                sres = sfetcher.fetch(url, timeout=timeout_sec + 2)
                html_text = sres.text if hasattr(sres, 'text') else str(sres)
                status_code = getattr(sres, 'status', 200)
                err_msg = ""
            except Exception as se:
                err_msg = f"{err_msg} | Stealth: {str(se)}"

    if html_text and len(html_text) > 500:
        articles = parse_articles(html_text, url, key)
        return {
            "sourceKey": key,
            "name": cfg['name'],
            "status": "success",
            "statusCode": status_code or 200,
            "articles": articles
        }
    else:
        return {
            "sourceKey": key,
            "name": cfg['name'],
            "status": "error",
            "error": err_msg or f"HTTP status {status_code}",
            "articles": []
        }

def main():
    parser = argparse.ArgumentParser(description="Fetch forex/commodity news and analysis")
    parser.add_argument("--sources", type=str, default="all", help="Comma-separated source keys or 'all'")
    parser.add_argument("--category", type=str, default="all", choices=["all", "technical", "fundamental"])
    parser.add_argument("--symbol", type=str, default="", help="Filter by symbol e.g. XAUUSD, EURUSD")
    parser.add_argument("--keyword", type=str, default="", help="Filter by keyword in title")
    parser.add_argument("--limit", type=int, default=15, help="Max articles to return")
    args = parser.parse_args()

    target_keys = list(SOURCES_CONFIG.keys())
    if args.sources and args.sources != "all":
        requested = [s.strip().lower() for s in args.sources.split(",")]
        target_keys = [k for k in target_keys if k.lower() in requested]

    all_articles = []
    source_results = []

    with ThreadPoolExecutor(max_workers=min(len(target_keys), 10)) as executor:
        future_map = {executor.submit(fetch_source, key): key for key in target_keys}
        for future in as_completed(future_map):
            res = future.result()
            source_results.append(res)
            if res["status"] == "success":
                all_articles.extend(res["articles"])

    filtered = all_articles
    if args.category != "all":
        filtered = [a for a in filtered if a["category"] == args.category]

    if args.symbol:
        sym = args.symbol.upper()
        if sym in ["XAUUSD", "GOLD", "VÀNG"]:
            filtered = [a for a in filtered if a["symbol"] in ["XAUUSD", "GOLD"]]
        else:
            filtered = [a for a in filtered if a["symbol"] == sym or sym in a["title"].upper()]

    if args.keyword:
        kw = args.keyword.lower()
        filtered = [a for a in filtered if kw in a["title"].lower() or kw in a["snippet"].lower()]

    final_articles = filtered[:args.limit]

    output = {
        "fetchedAt": datetime.now(timezone.utc).isoformat(),
        "totalArticles": len(final_articles),
        "activeSourcesCount": len([s for s in source_results if s["status"] == "success" and len(s["articles"]) > 0]),
        "failedSourcesCount": len([s for s in source_results if s["status"] == "error" or len(s["articles"]) == 0]),
        "articles": final_articles,
        "sourceStatuses": source_results
    }

    print(json.dumps(output, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()
