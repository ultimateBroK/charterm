#!/usr/bin/env python3
"""
Forex & Commodity News Aggregator using Scrapling and Pixi.
Organized into 2 primary partitions across 20 high-value sources:

PARTITION 1: Technical & Fundamental Deep Analysis (13 sources)
- Kitco News, Markets.com, Forex.com, Crux Investor, RoboForex, Dukascopy Fundamental/Technical,
  TradingKey, LiteFinance, FX Leaders, DailyForex, Investing.com XAUUSD, Economies.com Gold.

PARTITION 2: Flash Hot News & Market Drivers (7 sources)
- Fastbull Express News, Investing.com Economy/Forex/Commodities/Headlines, Telegram @vnwallstreet, Telegram @tintucvnws.
"""

import sys
import os
import json
import argparse
import logging
import re
import urllib.request
import xml.etree.ElementTree as ET
import email.utils
import html
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor, as_completed

logging.basicConfig(stream=sys.stderr, level=logging.ERROR)

def parse_iso_date(raw_date_str: str) -> str:
    if not raw_date_str:
        return datetime.now(timezone.utc).isoformat()
    raw = str(raw_date_str).strip()
    try:
        dt = email.utils.parsedate_to_datetime(raw)
        if dt:
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            return dt.astimezone(timezone.utc).isoformat()
    except Exception:
        pass
    try:
        dt = datetime.fromisoformat(raw.replace('Z', '+00:00'))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    except Exception:
        pass
    return raw

try:
    from scrapling import Fetcher, StealthyFetcher, Adaptor
except Exception:
    Fetcher = None
    StealthyFetcher = None
    Adaptor = None

try:
    import trafilatura
except Exception:
    trafilatura = None

try:
    import googlenewsdecoder
except Exception:
    googlenewsdecoder = None

try:
    from fastembed import TextEmbedding
    import numpy as np
except Exception:
    TextEmbedding = None
    np = None

_embedder_instance = None

def get_text_embedder():
    global _embedder_instance
    if _embedder_instance is None and TextEmbedding is not None:
        try:
            logging.getLogger("fastembed").setLevel(logging.ERROR)
            _embedder_instance = TextEmbedding(model_name="BAAI/bge-small-en-v1.5")
        except Exception as e:
            sys.stderr.write(f"FastEmbed init error: {e}\n")
            _embedder_instance = False
    return _embedder_instance if _embedder_instance else None

def split_into_sentences(text: str) -> list:
    if not text:
        return []
    raw_sentences = re.split(r'(?<=[.!?])\s+|\n+', text)
    clean_sentences = []
    for s in raw_sentences:
        cleaned = s.strip()
        if len(cleaned) >= 20 and not cleaned.lower().startswith(("cookie", "copyright", "subscribe", "sign in", "all rights reserved")):
            clean_sentences.append(cleaned)
    return clean_sentences

def extract_vector_key_excerpt(text: str, max_sentences: int = 2, max_chars: int = 500) -> str:
    sentences = split_into_sentences(text)
    if not sentences:
        return ""
    if len(sentences) <= max_sentences:
        joined = " ".join(sentences)
        return joined[:max_chars] if len(joined) > max_chars else joined

    embedder = get_text_embedder()
    if embedder is None or np is None:
        joined = " ".join(sentences[:max_sentences])
        return joined[:max_chars] if len(joined) > max_chars else joined

    try:
        embeddings = np.array(list(embedder.embed(sentences)))
        norm = np.linalg.norm(embeddings, axis=1, keepdims=True)
        norm[norm == 0] = 1e-10
        norm_emb = embeddings / norm
        
        sim_matrix = np.dot(norm_emb, norm_emb.T)
        scores = sim_matrix.sum(axis=1)

        top_indices = np.argsort(scores)[::-1][:max_sentences]
        top_indices_sorted = sorted(top_indices)

        selected = [sentences[i] for i in top_indices_sorted]
        excerpt = " ".join(selected)
        if len(excerpt) > max_chars:
            excerpt = excerpt[:max_chars - 3] + "..."
        return excerpt
    except Exception as e:
        sys.stderr.write(f"Vector summarization error: {e}\n")
        joined = " ".join(sentences[:max_sentences])
        return joined[:max_chars] if len(joined) > max_chars else joined

def resolve_article_url(url: str) -> str:
    if not url:
        return url
    if "news.google.com" in url and googlenewsdecoder is not None:
        try:
            result = googlenewsdecoder.new_decoderv1(url, interval=0.1)
            if isinstance(result, dict) and result.get("status"):
                return result.get("decoded_url") or url
        except Exception:
            pass
    return url

def fetch_and_enrich_article(article: dict, max_chars_full: int = 1500) -> dict:
    raw_url = article.get("url", "")
    target_url = resolve_article_url(raw_url)
    if target_url and target_url != raw_url:
        article["resolvedUrl"] = target_url

    if trafilatura is not None and target_url:
        try:
            html_text = ""
            if Fetcher is not None:
                try:
                    page = Fetcher.get(target_url, timeout=5.0)
                    if getattr(page, 'status', 0) == 200:
                        body = getattr(page, 'body', '')
                        html_text = body if isinstance(body, str) else body.decode('utf-8', errors='ignore')
                except Exception:
                    pass
            
            if not html_text:
                headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"}
                req = urllib.request.Request(target_url, headers=headers)
                with urllib.request.urlopen(req, timeout=5.0) as resp:
                    html_text = resp.read().decode('utf-8', errors='ignore')

            if html_text:
                extracted = trafilatura.extract(html_text, include_comments=False, include_tables=False)
                if extracted and len(extracted) >= 100:
                    clean_full = clean_text(extracted)
                    article["fullContent"] = clean_full[:max_chars_full] if len(clean_full) > max_chars_full else clean_full
                    excerpt = extract_vector_key_excerpt(clean_full, max_sentences=2)
                    if excerpt:
                        article["snippet"] = excerpt
        except Exception as e:
            sys.stderr.write(f"Enrichment error for {target_url}: {e}\n")

    return article

def enrich_articles_parallel(articles: list, max_workers: int = 8) -> list:
    if not articles:
        return articles
    workers = min(len(articles), max_workers)
    enriched = []
    with ThreadPoolExecutor(max_workers=workers) as executor:
        future_map = {executor.submit(fetch_and_enrich_article, art): art for art in articles}
        for future in as_completed(future_map):
            try:
                res = future.result()
                enriched.append(res)
            except Exception:
                enriched.append(future_map[future])
    
    url_to_enriched = {a.get("url"): a for a in enriched}
    return [url_to_enriched.get(a.get("url"), a) for a in articles]

SOURCES_CONFIG = {
    # --- PHÂN VÙNG 1: VÙNG PHÂN TÍCH KỸ THUẬT & CHUYÊN SÂU (ANALYSIS) ---
    "kitco": {
        "name": "Kitco News",
        "url": "https://news.google.com/rss/search?q=site:kitco.com/news&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "analysis",
        "category": "fundamental",
        "default_symbol": "XAUUSD"
    },
    "markets": {
        "name": "Markets.com News",
        "url": "https://news.google.com/rss/search?q=site:markets.com/news&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "analysis",
        "category": "technical",
        "default_symbol": "FOREX"
    },
    "forex_com": {
        "name": "Forex.com Analysis",
        "url": "https://news.google.com/rss/search?q=site:forex.com/en-sg/news-and-analysis/&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "analysis",
        "category": "technical",
        "default_symbol": "FOREX"
    },
    "crux_investor": {
        "name": "Crux Investor",
        "url": "https://news.google.com/rss/search?q=site:cruxinvestor.com/articles&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "analysis",
        "category": "fundamental",
        "default_symbol": "XAUUSD"
    },
    "roboforex": {
        "name": "RoboForex Forecast",
        "url": "https://news.google.com/rss/search?q=site:roboforex.com/beginners/analytics/forex-forecast/&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "analysis",
        "category": "technical",
        "default_symbol": "FOREX"
    },
    "dukascopy_fundamental": {
        "name": "Dukascopy Fundamental",
        "url": "https://news.google.com/rss/search?q=site:dukascopy.com/swiss/english/marketwatch/market-news/Fundamental-Analysis/&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "analysis",
        "category": "fundamental",
        "default_symbol": "FOREX"
    },
    "dukascopy_technical": {
        "name": "Dukascopy Technical",
        "url": "https://news.google.com/rss/search?q=site:dukascopy.com/swiss/english/marketwatch/market-news/Technical-Analysis/&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "analysis",
        "category": "technical",
        "default_symbol": "FOREX"
    },
    "tradingkey": {
        "name": "TradingKey Commodities",
        "url": "https://news.google.com/rss/search?q=site:tradingkey.com/news/commodities&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "analysis",
        "category": "fundamental",
        "default_symbol": "XAUUSD"
    },
    "litefinance": {
        "name": "LiteFinance Blog",
        "url": "https://news.google.com/rss/search?q=site:litefinance.org/blog/&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "analysis",
        "category": "technical",
        "default_symbol": "FOREX"
    },
    "fxleaders": {
        "name": "FX Leaders News",
        "url": "https://news.google.com/rss/search?q=site:fxleaders.com/news/&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "analysis",
        "category": "technical",
        "default_symbol": "FOREX"
    },
    "dailyforex": {
        "name": "DailyForex Technical",
        "url": "https://news.google.com/rss/search?q=site:dailyforex.com/forex-technical-analysis/&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "analysis",
        "category": "technical",
        "default_symbol": "FOREX"
    },
    "investing_xauusd": {
        "name": "Investing.com XAUUSD",
        "url": "https://news.google.com/rss/search?q=site:investing.com/currencies/xau-usd-news&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "analysis",
        "category": "technical",
        "default_symbol": "XAUUSD"
    },
    "fxstreet_analysis": {
        "name": "FXStreet Analysis",
        "url": "https://www.fxstreet.com/rss/analysis",
        "type": "rss",
        "partition": "analysis",
        "category": "technical",
        "default_symbol": "XAUUSD"
    },
    "fxstreet_news": {
        "name": "FXStreet News",
        "url": "https://www.fxstreet.com/rss/news",
        "type": "rss",
        "partition": "hot_news",
        "category": "fundamental",
        "default_symbol": "FOREX"
    },
    "forexlive": {
        "name": "ForexLive Feed",
        "url": "https://www.forexlive.com/feed",
        "type": "rss",
        "partition": "hot_news",
        "category": "fundamental",
        "default_symbol": "FOREX"
    },
    "economies_gold": {
        "name": "Economies.com Gold Analysis",
        "url": "https://news.google.com/rss/search?q=site:economies.com/commodities/gold-analysis&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "analysis",
        "category": "technical",
        "default_symbol": "XAUUSD"
    },

    # --- PHÂN VÙNG 2: VÙNG HOT NEWS & TIN TỨC TRỰC TIẾP (HOT_NEWS) ---
    "fastbull_express": {
        "name": "Fastbull Express News",
        "url": "https://www.fastbull.com/vi/express-news",
        "type": "fastbull",
        "partition": "hot_news",
        "category": "fundamental",
        "default_symbol": "FOREX"
    },
    "investing_economy": {
        "name": "Investing.com Economy",
        "url": "https://news.google.com/rss/search?q=site:investing.com/news/economy&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "hot_news",
        "category": "fundamental",
        "default_symbol": "MACRO"
    },
    "investing_forex": {
        "name": "Investing.com Forex",
        "url": "https://news.google.com/rss/search?q=site:investing.com/news/forex-news&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "hot_news",
        "category": "fundamental",
        "default_symbol": "FOREX"
    },
    "investing_commodities": {
        "name": "Investing.com Commodities",
        "url": "https://news.google.com/rss/search?q=site:investing.com/news/commodities-news&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "hot_news",
        "category": "fundamental",
        "default_symbol": "XAUUSD"
    },
    "investing_headlines": {
        "name": "Investing.com Headlines",
        "url": "https://news.google.com/rss/search?q=site:investing.com/news/headlines&hl=en-US&gl=US&ceid=US:en",
        "type": "rss",
        "partition": "hot_news",
        "category": "fundamental",
        "default_symbol": "BREAKING"
    },
    "telegram_vnwallstreet": {
        "name": "Telegram @vnwallstreet",
        "url": "https://t.me/s/vnwallstreet",
        "type": "telegram",
        "partition": "hot_news",
        "category": "fundamental",
        "default_symbol": "FOREX"
    },
    "telegram_tintucvnws": {
        "name": "Telegram @tintucvnws",
        "url": "https://t.me/s/tintucvnws",
        "type": "telegram",
        "partition": "hot_news",
        "category": "fundamental",
        "default_symbol": "FOREX"
    }
}

def detect_symbol(text: str, default_symbol: str) -> str:
    upper = text.upper()
    if any(k in upper for k in ["XAU", "GOLD", "VÀNG", "KIM LOẠI", "METAL"]):
        return "XAUUSD"
    if any(k in upper for k in ["EURUSD", "EUR/USD", "EURO"]):
        return "EURUSD"
    if any(k in upper for k in ["GBPUSD", "GBP/USD", "STERLING", "CABLE"]):
        return "GBPUSD"
    if any(k in upper for k in ["USDJPY", "USD/JPY", "YEN"]):
        return "USDJPY"
    if any(k in upper for k in ["BTC", "BITCOIN"]):
        return "BTCUSD"
    if any(k in upper for k in ["OIL", "CRUDE", "WTI", "DẦU"]):
        return "WTIUSD"
    if any(k in upper for k in ["FED", "WARSH", "POWELL", "CPI", "FOMC", "INFLATION", "LẠM PHÁT", "LÃI SUẤT"]):
        return "MACRO"
    return default_symbol

def clean_text(text: str) -> str:
    if not text:
        return ""
    text = html.unescape(text)
    text = re.sub(r'<[^>]+>', ' ', text)
    text = re.sub(r'&nbsp;?', ' ', text)
    text = re.sub(r'\s+', ' ', text)
    return text.strip()

def parse_fastbull_scrapling(page, source_key: str) -> list:
    articles = []
    cfg = SOURCES_CONFIG[source_key]
    
    items = page.css('.news-list, .preview-content-list')
    seen_contents = set()
    
    for item in items:
        raw_nodes = item.css('::text').getall()
        text = clean_text(" ".join([t.strip() for t in raw_nodes if t.strip()]))
        
        if len(text) < 15:
            continue
            
        clean_content = re.sub(r'^\d{2}:\d{2}:\d{2}\s*(Chia sẻ)?\s*', '', text).strip()
        if not clean_content or clean_content in seen_contents:
            continue
            
        seen_contents.add(clean_content)
        title = clean_content[:150] + ("..." if len(clean_content) > 150 else "")
        symbol = detect_symbol(clean_content, cfg['default_symbol'])
        
        articles.append({
            "title": title,
            "fullContent": clean_content,
            "url": cfg['url'],
            "source": cfg['name'],
            "sourceKey": source_key,
            "partition": cfg['partition'],
            "category": cfg['category'],
            "symbol": symbol,
            "snippet": title,
            "fetchedAt": datetime.now(timezone.utc).isoformat()
        })
        
        if len(articles) >= 20:
            break
            
    return articles

def parse_telegram_html(html_text: str, source_key: str) -> list:
    articles = []
    cfg = SOURCES_CONFIG[source_key]
    
    blocks = html_text.split('class="tgme_widget_message ')
    seen_contents = set()
    
    for b in reversed(blocks[1:]):
        post_match = re.search(r'data-post=\"([^\"]+)\"', b)
        text_match = re.search(r'class=\"[^\"]*tgme_widget_message_text[^\"]*\"[^>]*>(.*?)</div>', b, re.DOTALL)
        time_match = re.search(r'<time[^>]*datetime=\"([^\"]+)\"', b)
        
        if not text_match:
            continue
            
        full_content = clean_text(text_match.group(1))
        if len(full_content) < 10 or full_content in seen_contents:
            continue
            
        seen_contents.add(full_content)
        title = full_content[:150] + ("..." if len(full_content) > 150 else "")
        symbol = detect_symbol(full_content, cfg['default_symbol'])
        
        post_id = post_match.group(1) if post_match else ""
        post_url = f"https://t.me/{post_id}" if post_id else cfg['url']
        pub_date = parse_iso_date(time_match.group(1)) if time_match else datetime.now(timezone.utc).isoformat()

        articles.append({
            "title": title,
            "fullContent": full_content,
            "url": post_url,
            "source": cfg['name'],
            "sourceKey": source_key,
            "partition": cfg['partition'],
            "category": cfg['category'],
            "symbol": symbol,
            "snippet": title,
            "fetchedAt": pub_date
        })
        
        if len(articles) >= 40:
            break
            
    return articles

def jaccard_similarity(str1: str, str2: str) -> float:
    words1 = set(re.findall(r'\w+', str1.lower()))
    words2 = set(re.findall(r'\w+', str2.lower()))
    if not words1 or not words2:
        return 0.0
    return len(words1 & words2) / float(len(words1 | words2))

def deduplicate_articles(articles: list, threshold: float = 0.60) -> list:
    unique_articles = []
    for art in articles:
        is_dup = False
        for u in unique_articles:
            if jaccard_similarity(art["title"], u["title"]) > threshold:
                is_dup = True
                break
        if not is_dup:
            unique_articles.append(art)
    return unique_articles

def parse_rss_xml(xml_bytes: bytes, source_key: str) -> list:
    articles = []
    cfg = SOURCES_CONFIG[source_key]
    
    try:
        root = ET.fromstring(xml_bytes)
        channel = root.find('channel')
        if channel is None:
            return articles

        for item in channel.findall('item'):
            title_el = item.find('title')
            link_el = item.find('link')
            pub_date_el = item.find('pubDate')
            desc_el = item.find('description')
            content_el = item.find('{http://purl.org/rss/1.0/modules/content/}encoded') or item.find('encoded')
            
            title = clean_text(title_el.text) if title_el is not None and title_el.text else ""
            url = link_el.text if link_el is not None and link_el.text else ""
            raw_pub_date = pub_date_el.text if pub_date_el is not None and pub_date_el.text else ""
            pub_date = parse_iso_date(raw_pub_date)
            
            raw_desc = desc_el.text if desc_el is not None and desc_el.text else ""
            raw_content = content_el.text if content_el is not None and content_el.text else raw_desc
            clean_desc = clean_text(raw_content) if raw_content else (clean_text(raw_desc) if raw_desc else "")
            
            clean_title = re.sub(r'\s*-\s*(Investing\.com|Kitco|Markets\.com|Forex\.com|Crux Investor|RoboForex|Dukascopy|TradingKey|LiteFinance|FX Leaders|DailyForex|Economies\.com|FXStreet).*$', '', title, flags=re.IGNORECASE).strip()
            
            if clean_title:
                symbol = detect_symbol(f"{clean_title} {clean_desc}", cfg['default_symbol'])
                snippet_text = clean_desc if len(clean_desc) > 30 else clean_title
                if len(snippet_text) > 800:
                    snippet_text = snippet_text[:797] + "..."
                articles.append({
                    "title": clean_title,
                    "url": url,
                    "source": cfg['name'],
                    "sourceKey": source_key,
                    "partition": cfg['partition'],
                    "category": cfg['category'],
                    "symbol": symbol,
                    "snippet": snippet_text,
                    "fullContent": clean_desc or clean_title,
                    "fetchedAt": pub_date
                })
                
            if len(articles) >= 20:
                break

    except Exception as e:
        sys.stderr.write(f"XML Parsing error for {source_key}: {e}\n")
        
    return articles

def fetch_source(key: str, timeout_sec: float = 6.0) -> dict:
    cfg = SOURCES_CONFIG[key]
    url = cfg['url']
    source_type = cfg['type']
    
    status_code = 0
    err_msg = ""
    articles = []

    try:
        headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"}
        
        if source_type == "fastbull":
            try:
                req = urllib.request.Request(url, headers=headers)
                with urllib.request.urlopen(req, timeout=4.0) as resp:
                    html_text = resp.read().decode('utf-8', errors='ignore')
                    status_code = resp.status
                    if Adaptor is not None:
                        page = Adaptor(html_text)
                        articles = parse_fastbull_scrapling(page, key)
            except Exception as fe:
                err_msg = f"Fastbull fetch timeout/error: {fe}"

        elif source_type == "telegram":
            html_text = ""
            if Fetcher is not None:
                page = Fetcher.get(url, timeout=timeout_sec)
                status_code = getattr(page, 'status', 200)
                body = getattr(page, 'body', '')
                if isinstance(body, bytes):
                    html_text = body.decode('utf-8', errors='ignore')
                else:
                    html_text = str(body)
            else:
                req = urllib.request.Request(url, headers=headers)
                with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
                    html_bytes = resp.read()
                    status_code = resp.status
                    html_text = html_bytes.decode('utf-8', errors='ignore')
                    
            articles = parse_telegram_html(html_text, key)
        else:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
                xml_data = resp.read()
                status_code = resp.status
                articles = parse_rss_xml(xml_data, key)

    except Exception as e:
        err_msg = str(e)

    if articles:
        return {
            "sourceKey": key,
            "name": cfg['name'],
            "partition": cfg['partition'],
            "status": "success",
            "statusCode": status_code or 200,
            "articles": articles
        }
    else:
        return {
            "sourceKey": key,
            "name": cfg['name'],
            "partition": cfg['partition'],
            "status": "error",
            "error": err_msg or f"HTTP status {status_code} - No articles parsed",
            "articles": []
        }

def main():
    parser = argparse.ArgumentParser(description="Fetch forex/commodity news and analysis across 2 primary partitions")
    parser.add_argument("--partition", type=str, default="all", choices=["all", "analysis", "hot_news"], help="Filter by partition: all | analysis | hot_news")
    parser.add_argument("--sources", type=str, default="all", help="Comma-separated source keys or 'all'")
    parser.add_argument("--category", type=str, default="all", choices=["all", "technical", "fundamental"])
    parser.add_argument("--symbol", type=str, default="", help="Filter by symbol e.g. XAUUSD, EURUSD")
    parser.add_argument("--keyword", type=str, default="", help="Filter by keyword in title")
    parser.add_argument("--max-age-hours", type=float, default=48.0, help="Max article age in hours (default 48)")
    parser.add_argument("--limit", type=int, default=40, help="Max articles to return")
    args = parser.parse_args()

    target_keys = list(SOURCES_CONFIG.keys())

    if args.partition != "all":
        target_keys = [k for k in target_keys if SOURCES_CONFIG[k]["partition"] == args.partition]

    if args.sources and args.sources != "all":
        requested = [s.strip().lower() for s in args.sources.split(",") if s.strip()]
        matched_keys = set()
        for r in requested:
            for k in SOURCES_CONFIG.keys():
                k_lower = k.lower()
                k_no_prefix = k_lower.replace("telegram_", "")
                if r == k_lower or r == k_no_prefix or r in k_lower or k_lower in r or k_no_prefix in r:
                    matched_keys.add(k)
        target_keys = [k for k in target_keys if k in matched_keys]

    if not target_keys:
        output = {
            "fetchedAt": datetime.now(timezone.utc).isoformat(),
            "partitionFilter": args.partition,
            "totalArticles": 0,
            "activeSourcesCount": 0,
            "failedSourcesCount": 0,
            "articles": [],
            "sourceStatuses": []
        }
        print(json.dumps(output, ensure_ascii=False, indent=2))
        return

    all_articles = []
    source_results = []

    max_workers = max(1, min(len(target_keys), 20))
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        future_map = {executor.submit(fetch_source, key): key for key in target_keys}
        for future in as_completed(future_map):
            res = future.result()
            source_results.append(res)
            if res["status"] == "success":
                all_articles.extend(res["articles"])

    filtered = all_articles

    # 1. Recency 48-Hour Filter
    now_utc = datetime.now(timezone.utc)
    if args.max_age_hours > 0:
        recent_filtered = []
        for a in filtered:
            try:
                dt = datetime.fromisoformat(a["fetchedAt"].replace('Z', '+00:00'))
                age_hours = (now_utc - dt).total_seconds() / 3600.0
                if age_hours <= args.max_age_hours:
                    recent_filtered.append(a)
            except Exception:
                recent_filtered.append(a)
        if recent_filtered:
            filtered = recent_filtered

    if args.category != "all":
        cat_filtered = [a for a in filtered if a["category"] == args.category]
        if cat_filtered:
            filtered = cat_filtered

    if args.symbol:
        sym = args.symbol.upper()
        if sym in ["XAUUSD", "GOLD", "VÀNG"]:
            sym_filtered = [a for a in filtered if a["symbol"] in ["XAUUSD", "GOLD"] or any(k in a["title"].upper() or k in a["snippet"].upper() or k in a.get("fullContent", "").upper() for k in ["GOLD", "VÀNG", "XAU", "KIM LOẠI", "METAL"])]
        else:
            sym_filtered = [a for a in filtered if a["symbol"] == sym or sym in a["title"].upper() or sym in a["snippet"].upper() or sym in a.get("fullContent", "").upper()]
        
        if sym_filtered:
            filtered = sym_filtered

    if args.keyword:
        kw_terms = [t.strip().lower() for t in args.keyword.split() if t.strip()]
        kw_filtered = []
        for a in filtered:
            searchable = f"{a.get('title', '')} {a.get('snippet', '')} {a.get('fullContent', '')}".lower()
            if all(term in searchable for term in kw_terms):
                kw_filtered.append(a)
        filtered = kw_filtered

    def parse_date_key(article):
        try:
            return datetime.fromisoformat(article["fetchedAt"].replace('Z', '+00:00'))
        except Exception:
            return datetime.min.replace(tzinfo=timezone.utc)

    filtered.sort(key=parse_date_key, reverse=True)
    filtered = deduplicate_articles(filtered, threshold=0.60)
    final_articles = filtered[:args.limit]
    final_articles = enrich_articles_parallel(final_articles)

    output = {
        "fetchedAt": datetime.now(timezone.utc).isoformat(),
        "partitionFilter": args.partition,
        "totalArticles": len(final_articles),
        "activeSourcesCount": len([s for s in source_results if s["status"] == "success" and len(s["articles"]) > 0]),
        "failedSourcesCount": len([s for s in source_results if s["status"] == "error" or len(s["articles"]) == 0]),
        "articles": final_articles,
        "sourceStatuses": source_results
    }

    print(json.dumps(output, ensure_ascii=False, indent=2))

if __name__ == "__main__":
    main()

