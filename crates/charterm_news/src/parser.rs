use std::collections::HashSet;

use serde::{Deserialize, Serialize};

use crate::sources::SourceDef;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct WebArticle {
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub full_content: Option<String>,
    pub url: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub resolved_url: Option<String>,
    pub source: String,
    pub source_key: String,
    pub partition: String,
    pub category: String,
    pub symbol: String,
    pub snippet: String,
    pub fetched_at: String,
}

#[derive(Debug, Clone)]
pub struct ParsedArticle {
    pub article: WebArticle,
    pub fetched_epoch_secs: i64,
}

fn is_leap_year(y: i64) -> bool {
    (y % 4 == 0 && y % 100 != 0) || (y % 400 == 0)
}

fn days_in_month(y: i64, m: i64) -> i64 {
    match m {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 => {
            if is_leap_year(y) {
                29
            } else {
                28
            }
        }
        _ => 0,
    }
}

fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = y - era * 400;
    let doy = (153 * (if m > 2 { m - 3 } else { m + 9 }) + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

fn civil_from_days(z: i64) -> (i64, i64, i64) {
    let z = z + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = if m <= 2 { y + 1 } else { y };
    (year, m, d)
}

pub fn format_iso_utc(epoch_secs: i64) -> String {
    let clamped = epoch_secs.clamp(-62_135_596_800, 253_402_300_799);
    let days = clamped.div_euclid(86_400);
    let sec_of_day = clamped.rem_euclid(86_400);
    let hour = sec_of_day / 3600;
    let minute = (sec_of_day % 3600) / 60;
    let second = sec_of_day % 60;
    let (year, month, day) = civil_from_days(days);
    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}.000Z",
        year, month, day, hour, minute, second
    )
}

fn month_num(name: &str) -> Option<i64> {
    match name.to_ascii_lowercase().as_str() {
        "jan" | "january" => Some(1),
        "feb" | "february" => Some(2),
        "mar" | "march" => Some(3),
        "apr" | "april" => Some(4),
        "may" => Some(5),
        "jun" | "june" => Some(6),
        "jul" | "july" => Some(7),
        "aug" | "august" => Some(8),
        "sep" | "sept" | "september" => Some(9),
        "oct" | "october" => Some(10),
        "nov" | "november" => Some(11),
        "dec" | "december" => Some(12),
        _ => None,
    }
}

fn parse_tz_offset_secs(tok: &str) -> Option<i64> {
    let upper = tok.trim().to_ascii_uppercase();
    if !upper.is_ascii() {
        return None;
    }
    match upper.as_str() {
        "Z" | "UTC" | "GMT" | "UT" => return Some(0),
        "EDT" => return Some(-4 * 3600),
        "EST" | "CDT" => return Some(-5 * 3600),
        "CST" | "MDT" => return Some(-6 * 3600),
        "MST" | "PDT" => return Some(-7 * 3600),
        "PST" => return Some(-8 * 3600),
        _ => {}
    }
    let bytes = upper.as_bytes();
    if bytes.is_empty() || (bytes[0] != b'+' && bytes[0] != b'-') {
        return None;
    }
    let sign: i64 = if bytes[0] == b'-' { -1 } else { 1 };
    let rest: String = upper[1..].chars().filter(|c| *c != ':').collect();
    if !rest.is_ascii() {
        return None;
    }
    if rest.len() == 4 {
        let hh: i64 = rest[..2].parse().ok()?;
        let mm: i64 = rest[2..4].parse().ok()?;
        if hh > 23 || mm > 59 {
            return None;
        }
        return Some(sign * (hh * 3600 + mm * 60));
    } else if rest.len() == 2 {
        let hh: i64 = rest.parse().ok()?;
        if hh > 23 {
            return None;
        }
        return Some(sign * hh * 3600);
    }
    None
}

fn validate_and_build_utc_secs(
    year: i64,
    month: i64,
    day: i64,
    hour: i64,
    min: i64,
    sec: i64,
    offset_secs: i64,
) -> Option<i64> {
    if !(1900..=9999).contains(&year)
        || !(1..=12).contains(&month)
        || !(1..=days_in_month(year, month)).contains(&day)
        || !(0..=23).contains(&hour)
        || !(0..=59).contains(&min)
        || !(0..=60).contains(&sec)
    {
        return None;
    }
    let base_days = days_from_civil(year, month, day);
    let day_secs = base_days.checked_mul(86_400)?;
    let h_secs = hour.checked_mul(3600)?;
    let m_secs = min.checked_mul(60)?;
    day_secs
        .checked_add(h_secs)?
        .checked_add(m_secs)?
        .checked_add(sec)?
        .checked_sub(offset_secs)
}

fn parse_iso_datetime(s: &str) -> Option<i64> {
    let trimmed = s.trim();
    if !trimmed.is_ascii() || trimmed.len() < 10 {
        return None;
    }
    let b = trimmed.as_bytes();
    if b.get(4) != Some(&b'-') || b.get(7) != Some(&b'-') {
        return None;
    }
    let year: i64 = trimmed[0..4].parse().ok()?;
    let month: i64 = trimmed[5..7].parse().ok()?;
    let day: i64 = trimmed[8..10].parse().ok()?;
    if trimmed.len() == 10 {
        return validate_and_build_utc_secs(year, month, day, 0, 0, 0, 0);
    }
    let sep = *b.get(10)?;
    if sep != b'T' && sep != b't' && sep != b' ' {
        return None;
    }
    let time_part = &trimmed[11..];
    if time_part.len() < 5 || time_part.as_bytes().get(2) != Some(&b':') {
        return None;
    }
    let hour: i64 = time_part[0..2].parse().ok()?;
    let min: i64 = time_part[3..5].parse().ok()?;
    let mut pos = 5usize;
    let mut sec = 0i64;
    if time_part.as_bytes().get(pos) == Some(&b':') {
        pos += 1;
        let sec_end = pos + 2;
        if sec_end <= time_part.len() {
            sec = time_part[pos..sec_end].parse().ok()?;
            pos = sec_end;
        } else {
            return None;
        }
    }
    if time_part.as_bytes().get(pos) == Some(&b'.') {
        pos += 1;
        while pos < time_part.len() && time_part.as_bytes()[pos].is_ascii_digit() {
            pos += 1;
        }
    }
    let tz_str = time_part[pos..].trim();
    let offset_secs = if tz_str.is_empty() {
        0
    } else {
        parse_tz_offset_secs(tz_str)?
    };
    validate_and_build_utc_secs(year, month, day, hour, min, sec, offset_secs)
}

fn parse_rfc2822_datetime(s: &str) -> Option<i64> {
    let mut cleaned = s.trim();
    if !cleaned.is_ascii() {
        return None;
    }
    if let Some(comma) = cleaned.find(',') {
        cleaned = cleaned[comma + 1..].trim();
    }
    let parts: Vec<&str> = cleaned.split_whitespace().collect();
    if parts.len() < 4 {
        return None;
    }
    let day: i64 = parts[0].parse().ok()?;
    let month: i64 = month_num(parts[1])?;
    let raw_year: i64 = parts[2].parse().ok()?;
    if raw_year < 0 {
        return None;
    }
    let year = if raw_year < 100 {
        raw_year + if raw_year < 50 { 2000 } else { 1900 }
    } else {
        raw_year
    };
    let hms: Vec<&str> = parts[3].split(':').collect();
    if hms.len() < 2 || hms.len() > 3 {
        return None;
    }
    let hour: i64 = hms[0].parse().ok()?;
    let min: i64 = hms[1].parse().ok()?;
    let sec: i64 = hms.get(2).and_then(|v| v.parse().ok()).unwrap_or(0);
    let offset_secs = match parts.get(4) {
        Some(t) => parse_tz_offset_secs(t)?,
        None => 0,
    };
    validate_and_build_utc_secs(year, month, day, hour, min, sec, offset_secs)
}

pub fn parse_pub_date(raw: &str, now_secs: i64) -> (i64, String) {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return (now_secs, format_iso_utc(now_secs));
    }
    if let Some(ts) = parse_rfc2822_datetime(trimmed).or_else(|| parse_iso_datetime(trimmed)) {
        return (ts, format_iso_utc(ts));
    }
    // Always return valid normalized ISO UTC on malformed dates so downstream JS Date parsing never gets NaN.
    (now_secs, format_iso_utc(now_secs))
}

fn decode_entities(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut i = 0;
    let bytes = input.as_bytes();
    while i < bytes.len() {
        if bytes[i] == b'&' {
            if let Some(rel_semi) = input[i..].find(';') {
                if rel_semi <= 12 {
                    let ent = &input[i + 1..i + rel_semi];
                    let decoded = match ent {
                        "amp" => Some('&'),
                        "lt" => Some('<'),
                        "gt" => Some('>'),
                        "quot" => Some('"'),
                        "apos" => Some('\''),
                        "nbsp" => Some(' '),
                        "ndash" => Some('-'),
                        "mdash" => Some('-'),
                        "rsquo" | "lsquo" => Some('\''),
                        "rdquo" | "ldquo" => Some('"'),
                        _ if ent.starts_with("#x") || ent.starts_with("#X") => {
                            u32::from_str_radix(&ent[2..], 16).ok().and_then(char::from_u32)
                        }
                        _ if ent.starts_with('#') => {
                            ent[1..].parse::<u32>().ok().and_then(char::from_u32)
                        }
                        _ => None,
                    };
                    if let Some(ch) = decoded {
                        out.push(ch);
                        i += rel_semi + 1;
                        continue;
                    }
                }
            }
        }
        let ch = input[i..].chars().next().unwrap();
        out.push(ch);
        i += ch.len_utf8();
    }
    out
}

fn strip_cdata(s: &str) -> String {
    let mut work = s.trim().to_string();
    loop {
        if let Some(start) = work.find("<![CDATA[") {
            if let Some(rel_end) = work[start + 9..].find("]]>") {
                let inner = &work[start + 9..start + 9 + rel_end];
                let mut next = String::with_capacity(work.len());
                next.push_str(&work[..start]);
                next.push_str(inner);
                next.push_str(&work[start + 9 + rel_end + 3..]);
                work = next;
                continue;
            }
        }
        break;
    }
    work
}

pub fn clean_text(text: &str) -> String {
    if text.is_empty() {
        return String::new();
    }
    let no_cdata = strip_cdata(text);
    // Decode first so escaped tags (&lt;p&gt;) strip cleanly, then mask literal '<' (e.g., "CPI < 2.5%")
    let unescaped = decode_entities(&no_cdata);
    let mut stripped = String::with_capacity(unescaped.len());
    let mut i = 0usize;
    let bytes = unescaped.as_bytes();
    while i < bytes.len() {
        if bytes[i] == b'<' {
            let next_byte = bytes.get(i + 1).copied().unwrap_or(0);
            let looks_like_tag = next_byte.is_ascii_alphabetic()
                || next_byte == b'/'
                || next_byte == b'!'
                || next_byte == b'?';
            if looks_like_tag {
                if let Some(rel_gt) = unescaped[i + 1..].find('>') {
                    stripped.push(' ');
                    i += 1 + rel_gt + 1;
                    continue;
                }
            }
            stripped.push('<');
            i += 1;
            continue;
        }
        let ch = unescaped[i..].chars().next().unwrap();
        stripped.push(ch);
        i += ch.len_utf8();
    }
    stripped.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn truncate_chars(s: &str, max_chars: usize) -> String {
    for (count, (idx, _)) in s.char_indices().enumerate() {
        if count == max_chars {
            return s[..idx].to_string();
        }
    }
    s.to_string()
}

fn truncate_ellipsis(s: &str, max_chars: usize) -> String {
    let char_count = s.chars().count();
    if char_count <= max_chars {
        return s.to_string();
    }
    let keep = max_chars.saturating_sub(3);
    format!("{}...", truncate_chars(s, keep))
}

pub fn detect_symbol(text: &str, default_symbol: &str) -> String {
    let upper = text.to_uppercase();
    if ["XAU", "GOLD", "VÀNG", "KIM LOẠI", "METAL"]
        .iter()
        .any(|k| upper.contains(k))
    {
        return "XAUUSD".to_string();
    }
    if ["EURUSD", "EUR/USD", "EURO"]
        .iter()
        .any(|k| upper.contains(k))
    {
        return "EURUSD".to_string();
    }
    if ["GBPUSD", "GBP/USD", "STERLING", "CABLE"]
        .iter()
        .any(|k| upper.contains(k))
    {
        return "GBPUSD".to_string();
    }
    if ["USDJPY", "USD/JPY", "YEN"]
        .iter()
        .any(|k| upper.contains(k))
    {
        return "USDJPY".to_string();
    }
    if ["BTC", "BITCOIN"].iter().any(|k| upper.contains(k)) {
        return "BTCUSD".to_string();
    }
    if ["OIL", "CRUDE", "WTI", "DẦU"]
        .iter()
        .any(|k| upper.contains(k))
    {
        return "WTIUSD".to_string();
    }
    if [
        "FED",
        "WARSH",
        "POWELL",
        "CPI",
        "FOMC",
        "INFLATION",
        "LẠM PHÁT",
        "LÃI SUẤT",
    ]
    .iter()
    .any(|k| upper.contains(k))
    {
        return "MACRO".to_string();
    }
    default_symbol.to_string()
}

fn strip_source_title_suffix(title: &str) -> String {
    const PUBLISHERS: &[&str] = &[
        "investing.com",
        "kitco",
        "markets.com",
        "forex.com",
        "crux investor",
        "roboforex",
        "dukascopy",
        "tradingkey",
        "litefinance",
        "fx leaders",
        "dailyforex",
        "economies.com",
        "fxstreet",
    ];
    let lower = title.to_ascii_lowercase();
    for (idx, _) in title.match_indices('-') {
        let after = lower[idx + 1..].trim_start();
        if PUBLISHERS.iter().any(|p| after.starts_with(p)) {
            return title[..idx].trim().to_string();
        }
    }
    title.trim().to_string()
}

fn extract_matching_tag_body(rest: &str, tag_name: &str) -> Option<(usize, usize)> {
    let open_prefix = format!("<{}", tag_name);
    let close_tag = format!("</{}>", tag_name);
    let mut depth = 1i32;
    let mut scan = 0usize;
    let bytes = rest.as_bytes();
    while scan < bytes.len() {
        if rest[scan..].starts_with(&open_prefix) {
            let after = bytes.get(scan + open_prefix.len()).copied().unwrap_or(0);
            if after == b'>' || after.is_ascii_whitespace() {
                if let Some(gt) = rest[scan..].find('>') {
                    let is_self_closing = rest[scan..scan + gt].trim_end().ends_with('/');
                    if !is_self_closing {
                        depth += 1;
                    }
                    scan += gt + 1;
                    continue;
                }
            }
        } else if rest[scan..].starts_with(&close_tag) {
            depth -= 1;
            if depth == 0 {
                return Some((scan, scan + close_tag.len()));
            }
            scan += close_tag.len();
            continue;
        }
        let ch = rest[scan..].chars().next().unwrap();
        scan += ch.len_utf8();
    }
    None
}

fn extract_tag_blocks<'a>(haystack: &'a str, tag_name: &str) -> Vec<&'a str> {
    let open_pat = format!("<{}", tag_name);
    let mut blocks = Vec::new();
    let mut cursor = 0usize;
    while let Some(rel_start) = haystack[cursor..].find(&open_pat) {
        let start = cursor + rel_start;
        let after_name = start + open_pat.len();
        let next_byte = haystack.as_bytes().get(after_name).copied().unwrap_or(b' ');
        if next_byte != b'>' && next_byte != b'/' && !next_byte.is_ascii_whitespace() {
            cursor = after_name;
            continue;
        }
        let Some(rel_open_end) = haystack[after_name..].find('>') else {
            break;
        };
        let open_end = after_name + rel_open_end;
        if haystack[start..open_end].trim_end().ends_with('/') {
            // Self-closing tag (<p/>, <link/>, <summary/>) has no body; advance safely.
            cursor = open_end + 1;
            continue;
        }
        let content_start = open_end + 1;
        if let Some((body_len, end_offset)) =
            extract_matching_tag_body(&haystack[content_start..], tag_name)
        {
            blocks.push(&haystack[content_start..content_start + body_len]);
            cursor = content_start + end_offset;
        } else {
            break;
        }
    }
    blocks
}

fn extract_first_tag_inner<'a>(block: &'a str, tag_name: &str) -> Option<&'a str> {
    extract_tag_blocks(block, tag_name).into_iter().next()
}

fn extract_attr<'a>(tag_chunk: &'a str, attr: &str) -> Option<&'a str> {
    for quote in ['"', '\''] {
        let needle = format!("{}={}", attr, quote);
        let mut offset = 0usize;
        while let Some(rel) = tag_chunk[offset..].find(&needle) {
            let pos = offset + rel;
            let boundary_ok =
                pos == 0 || tag_chunk.as_bytes()[pos - 1].is_ascii_whitespace();
            if boundary_ok {
                let start = pos + needle.len();
                if let Some(end) = tag_chunk[start..].find(quote) {
                    return Some(&tag_chunk[start..start + end]);
                }
            }
            offset = pos + 1;
        }
    }
    None
}

fn resolve_url(base_feed_url: &str, candidate: &str) -> String {
    let trimmed = candidate.trim();
    if trimmed.is_empty()
        || trimmed.starts_with("http://")
        || trimmed.starts_with("https://")
    {
        return trimmed.to_string();
    }
    if let Some(scheme_pos) = base_feed_url.find("://") {
        let after_scheme = &base_feed_url[scheme_pos + 3..];
        let host_end = after_scheme
            .find('/')
            .map(|i| scheme_pos + 3 + i)
            .unwrap_or(base_feed_url.len());
        let origin = &base_feed_url[..host_end];
        if trimmed.starts_with('/') {
            return format!("{}{}", origin, trimmed);
        }
        return format!("{}/{}", origin, trimmed);
    }
    trimmed.to_string()
}

fn extract_atom_or_rss_link_attr(item: &str) -> Option<String> {
    let mut fallback_href: Option<String> = None;
    let mut cursor = 0usize;
    while let Some(rel) = item[cursor..].find("<link") {
        let start = cursor + rel;
        let next = item.as_bytes().get(start + 5).copied().unwrap_or(b' ');
        if next != b'>' && next != b'/' && !next.is_ascii_whitespace() {
            cursor = start + 5;
            continue;
        }
        let Some(end) = item[start..].find('>') else {
            break;
        };
        let tag = &item[start..start + end + 1];
        if let Some(href) = extract_attr(tag, "href") {
            let clean_href = decode_entities(href).trim().to_string();
            let rel_attr = extract_attr(tag, "rel").map(|r| r.trim().to_ascii_lowercase());
            if rel_attr.is_none() || rel_attr.as_deref() == Some("alternate") {
                return Some(clean_href);
            }
            if fallback_href.is_none() {
                fallback_href = Some(clean_href);
            }
        }
        cursor = start + end + 1;
    }
    fallback_href
}

pub fn parse_rss_xml(xml_bytes: &[u8], src: &SourceDef, now_secs: i64) -> Vec<ParsedArticle> {
    let xml = String::from_utf8_lossy(xml_bytes);
    let items = extract_tag_blocks(&xml, "item");
    let is_atom = items.is_empty();
    let entries = if is_atom {
        extract_tag_blocks(&xml, "entry")
    } else {
        items
    };

    let mut out = Vec::new();
    for item in entries {
        let raw_title = extract_first_tag_inner(item, "title").unwrap_or("");
        let title_clean = strip_source_title_suffix(&clean_text(raw_title));
        if title_clean.is_empty() {
            continue;
        }

        let raw_url = if is_atom {
            extract_atom_or_rss_link_attr(item).unwrap_or_else(|| {
                extract_first_tag_inner(item, "link")
                    .map(clean_text)
                    .unwrap_or_default()
            })
        } else {
            let link_text = extract_first_tag_inner(item, "link")
                .map(|s| decode_entities(&strip_cdata(s)).trim().to_string())
                .filter(|s| !s.is_empty());
            link_text
                .or_else(|| extract_atom_or_rss_link_attr(item))
                .or_else(|| {
                    extract_first_tag_inner(item, "guid")
                        .map(|s| decode_entities(&strip_cdata(s)).trim().to_string())
                        .filter(|s| s.starts_with("http://") || s.starts_with("https://"))
                })
                .unwrap_or_default()
        };
        let url = resolve_url(&src.url, &raw_url);

        let raw_date = extract_first_tag_inner(item, "pubDate")
            .or_else(|| extract_first_tag_inner(item, "published"))
            .or_else(|| extract_first_tag_inner(item, "updated"))
            .unwrap_or("");
        let (epoch, fetched_at) = parse_pub_date(&strip_cdata(raw_date), now_secs);

        let raw_desc = extract_first_tag_inner(item, "description")
            .or_else(|| extract_first_tag_inner(item, "summary"))
            .unwrap_or("");
        let raw_content = extract_first_tag_inner(item, "content:encoded")
            .or_else(|| extract_first_tag_inner(item, "encoded"))
            .or_else(|| extract_first_tag_inner(item, "content"))
            .unwrap_or(raw_desc);

        let desc_clean = clean_text(raw_content);
        let desc_final = if desc_clean.is_empty() && !raw_desc.is_empty() {
            clean_text(raw_desc)
        } else {
            desc_clean
        };

        let symbol = detect_symbol(&format!("{} {}", title_clean, desc_final), &src.default_symbol);
        let snippet = if desc_final.chars().count() > 30 {
            truncate_ellipsis(&desc_final, 800)
        } else {
            title_clean.clone()
        };
        let full_content = if desc_final.is_empty() {
            title_clean.clone()
        } else {
            desc_final
        };

        out.push(ParsedArticle {
            fetched_epoch_secs: epoch,
            article: WebArticle {
                title: title_clean,
                full_content: Some(full_content),
                url,
                resolved_url: None,
                source: src.name.clone(),
                source_key: src.key.clone(),
                partition: src.partition.clone(),
                category: src.category.clone(),
                symbol,
                snippet,
                fetched_at,
            },
        });
        if out.len() >= 20 {
            break;
        }
    }
    out
}

pub fn parse_telegram_html(html: &str, src: &SourceDef, now_secs: i64) -> Vec<ParsedArticle> {
    let parts: Vec<&str> = html.split("class=\"tgme_widget_message ").collect();
    if parts.len() <= 1 {
        return Vec::new();
    }
    let mut out = Vec::new();
    let mut seen = HashSet::new();
    for block in parts[1..].iter().rev() {
        let open_div = block.split('>').next().unwrap_or("");
        let post_id = extract_attr(open_div, "data-post").unwrap_or("");
        let Some(msg_class_pos) = block.find("tgme_widget_message_text") else {
            continue;
        };
        let Some(tag_end) = block[msg_class_pos..].find('>') else {
            continue;
        };
        let text_start = msg_class_pos + tag_end + 1;
        let rest = &block[text_start..];
        let Some((inner_end, _)) = extract_matching_tag_body(rest, "div") else {
            continue;
        };
        let full_content = clean_text(&rest[..inner_end]);
        if full_content.chars().count() < 10 || !seen.insert(full_content.clone()) {
            continue;
        }
        let post_url = if !post_id.is_empty() {
            format!("https://t.me/{}", post_id)
        } else {
            src.url.clone()
        };
        let (epoch, fetched_at) = block
            .find("<time")
            .and_then(|t| block[t..].find('>').map(|e| &block[t..t + e + 1]))
            .and_then(|tag| extract_attr(tag, "datetime"))
            .map(|dt| parse_pub_date(dt, now_secs))
            .unwrap_or_else(|| (now_secs, format_iso_utc(now_secs)));

        let title = truncate_ellipsis(&full_content, 150);
        let symbol = detect_symbol(&full_content, &src.default_symbol);
        out.push(ParsedArticle {
            fetched_epoch_secs: epoch,
            article: WebArticle {
                title: title.clone(),
                full_content: Some(full_content),
                url: post_url,
                resolved_url: None,
                source: src.name.clone(),
                source_key: src.key.clone(),
                partition: src.partition.clone(),
                category: src.category.clone(),
                symbol,
                snippet: title,
                fetched_at,
            },
        });
        if out.len() >= 40 {
            break;
        }
    }
    out
}

fn strip_fastbull_time_prefix(s: &str) -> String {
    let b = s.as_bytes();
    if b.len() >= 8
        && b[0].is_ascii_digit()
        && b[1].is_ascii_digit()
        && b[2] == b':'
        && b[3].is_ascii_digit()
        && b[4].is_ascii_digit()
        && b[5] == b':'
        && b[6].is_ascii_digit()
        && b[7].is_ascii_digit()
    {
        let mut rest = s[8..].trim_start();
        if let Some(after) = rest.strip_prefix("Chia sẻ") {
            rest = after.trim_start();
        }
        return rest.to_string();
    }
    s.trim().to_string()
}

pub fn parse_fastbull_html(html: &str, src: &SourceDef, now_secs: i64) -> Vec<ParsedArticle> {
    let mut out = Vec::new();
    let mut seen = HashSet::new();
    let mut cursor = 0usize;

    while let Some(rel_lt) = html[cursor..].find('<') {
        let tag_start = cursor + rel_lt;
        if html[tag_start..].starts_with("<script") {
            if let Some(end_s) = html[tag_start..].find("</script>") {
                cursor = tag_start + end_s + 9;
                continue;
            }
        } else if html[tag_start..].starts_with("<style") {
            if let Some(end_s) = html[tag_start..].find("</style>") {
                cursor = tag_start + end_s + 8;
                continue;
            }
        }
        let Some(rel_gt) = html[tag_start..].find('>') else {
            break;
        };
        let open_tag = &html[tag_start..tag_start + rel_gt + 1];
        let tag_name = html[tag_start + 1..tag_start + rel_gt]
            .split_whitespace()
            .next()
            .unwrap_or("");
        cursor = tag_start + rel_gt + 1;

        if tag_name.is_empty()
            || tag_name.starts_with('/')
            || tag_name.starts_with('!')
            || open_tag.trim_end().ends_with("/>")
        {
            continue;
        }
        let Some(cls_val) = extract_attr(open_tag, "class") else {
            continue;
        };
        let is_news_container = cls_val
            .split_whitespace()
            .any(|tok| tok == "news-list" || tok == "preview-content-list");
        if !is_news_container {
            continue;
        }

        let Some((body_len, end_offset)) = extract_matching_tag_body(
            &html[cursor..],
            tag_name,
        ) else {
            continue;
        };
        let raw_block = &html[cursor..cursor + body_len];
        cursor += end_offset;

        let text = clean_text(raw_block);
        if text.chars().count() < 15 {
            continue;
        }
        let clean_content = strip_fastbull_time_prefix(&text);
        if clean_content.is_empty() || !seen.insert(clean_content.clone()) {
            continue;
        }
        let title = truncate_ellipsis(&clean_content, 150);
        let symbol = detect_symbol(&clean_content, &src.default_symbol);
        out.push(ParsedArticle {
            fetched_epoch_secs: now_secs,
            article: WebArticle {
                title: title.clone(),
                full_content: Some(clean_content),
                url: src.url.clone(),
                resolved_url: None,
                source: src.name.clone(),
                source_key: src.key.clone(),
                partition: src.partition.clone(),
                category: src.category.clone(),
                symbol,
                snippet: title,
                fetched_at: format_iso_utc(now_secs),
            },
        });
        if out.len() >= 20 {
            break;
        }
    }
    out
}

fn word_tokens(s: &str) -> HashSet<String> {
    let mut set = HashSet::new();
    let mut cur = String::new();
    for ch in s.chars() {
        if ch.is_alphanumeric() || ch == '_' {
            for lc in ch.to_lowercase() {
                cur.push(lc);
            }
        } else if !cur.is_empty() {
            set.insert(std::mem::take(&mut cur));
        }
    }
    if !cur.is_empty() {
        set.insert(cur);
    }
    set
}

pub fn jaccard_similarity(a: &str, b: &str) -> f64 {
    let w1 = word_tokens(a);
    let w2 = word_tokens(b);
    if w1.is_empty() || w2.is_empty() {
        return 0.0;
    }
    let inter = w1.intersection(&w2).count();
    let union = w1.union(&w2).count();
    if union == 0 {
        0.0
    } else {
        inter as f64 / union as f64
    }
}

pub fn deduplicate_articles(articles: Vec<WebArticle>, threshold: f64) -> Vec<WebArticle> {
    let mut unique: Vec<WebArticle> = Vec::with_capacity(articles.len());
    for art in articles {
        let is_dup = unique
            .iter()
            .any(|u| jaccard_similarity(&art.title, &u.title) > threshold);
        if !is_dup {
            unique.push(art);
        }
    }
    unique
}

pub fn extract_html_article_excerpt(html: &str, max_full_chars: usize) -> Option<(String, String)> {
    let paragraphs = extract_tag_blocks(html, "p");
    let mut good_sentences = Vec::new();
    let mut full_parts = Vec::new();
    for p in paragraphs {
        let cleaned = clean_text(p);
        if cleaned.chars().count() < 20 {
            continue;
        }
        let lower = cleaned.to_ascii_lowercase();
        if lower.starts_with("cookie")
            || lower.starts_with("copyright")
            || lower.starts_with("subscribe")
            || lower.starts_with("sign in")
            || lower.starts_with("all rights reserved")
        {
            continue;
        }
        if good_sentences.len() < 2 {
            good_sentences.push(cleaned.clone());
        }
        full_parts.push(cleaned);
    }
    let full = full_parts.join(" ");
    if full.chars().count() < 100 {
        return None;
    }
    let full_capped = truncate_chars(&full, max_full_chars);
    let excerpt_joined = good_sentences.join(" ");
    let snippet = truncate_ellipsis(&excerpt_joined, 500);
    Some((full_capped, snippet))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mock_source(key: &str, source_type: &str, sym: &str) -> SourceDef {
        SourceDef {
            key: key.to_string(),
            name: format!("Name {}", key),
            url: "https://example.com/feed".to_string(),
            source_type: source_type.to_string(),
            partition: "analysis".to_string(),
            category: "fundamental".to_string(),
            default_symbol: sym.to_string(),
        }
    }

    #[test]
    fn parses_rss_xml_and_atom_with_cdata_entities_and_utf8() {
        let src = mock_source("kitco", "rss", "XAUUSD");
        let xml = r#"<?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
          <channel>
            <item>
              <title><![CDATA[Giá Vàng tăng &amp; bứt phá - Kitco News]]></title>
              <link>https://www.kitco.com/news/1</link>
              <pubDate>Wed, 01 Jul 2026 14:30:00 +0000</pubDate>
              <description>&lt;p&gt;Short desc&lt;/p&gt;</description>
              <content:encoded><![CDATA[<p>Vàng XAUUSD bứt phá mạnh mẽ qua kháng cự khi Fed phát tín hiệu ôn hòa.</p>]]></content:encoded>
            </item>
          </channel>
        </rss>"#;
        let items = parse_rss_xml(xml.as_bytes(), &src, 1_782_916_200);
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].article.title, "Giá Vàng tăng & bứt phá");
        assert_eq!(items[0].article.symbol, "XAUUSD");
        assert!(items[0].article.snippet.contains("Fed phát tín hiệu"));
        assert_eq!(items[0].article.fetched_at, "2026-07-01T14:30:00.000Z");

        let atom = r#"<feed xmlns="http://www.w3.org/2005/Atom">
          <entry>
            <title>EUR/USD consolidates cleanly</title>
            <link href="https://example.com/atom/1" />
            <updated>2026-07-01T10:00:00Z</updated>
            <summary>Detailed technical euro summary exceeding thirty characters here.</summary>
          </entry>
        </feed>"#;
        let atom_items = parse_rss_xml(atom.as_bytes(), &src, 1_782_916_200);
        assert_eq!(atom_items.len(), 1);
        assert_eq!(atom_items[0].article.url, "https://example.com/atom/1");
        assert_eq!(atom_items[0].article.symbol, "EURUSD");
    }

    #[test]
    fn parses_telegram_html_latest_first() {
        let src = mock_source("telegram_vnwallstreet", "telegram", "FOREX");
        let html = r#"
        <div class="tgme_widget_message wrap" data-post="vnwallstreet/101">
          <div class="tgme_widget_message_text js-message_text">Fed giữ nguyên lãi suất <b>FOMC</b> hôm nay &amp; đồng USD giảm.</div>
          <time datetime="2026-07-01T12:00:00+00:00"></time>
        </div>
        <div class="tgme_widget_message wrap" data-post="vnwallstreet/102">
          <div class="tgme_widget_message_text">Giá vàng lập đỉnh mới gần $3500 trong phiên Mỹ!</div>
          <time datetime="2026-07-01T13:15:00Z"></time>
        </div>"#;
        let items = parse_telegram_html(html, &src, 1_782_916_200);
        assert_eq!(items.len(), 2);
        assert_eq!(items[0].article.url, "https://t.me/vnwallstreet/102");
        assert_eq!(items[0].article.symbol, "XAUUSD");
        assert_eq!(items[1].article.symbol, "MACRO");
    }

    #[test]
    fn parses_fastbull_html_strips_time_prefix() {
        let src = mock_source("fastbull_express", "fastbull", "FOREX");
        let html = r#"
        <div class="news-list">
          <span>14:05:12 Chia sẻ </span>
          <a>USD/JPY giảm mạnh sau phát biểu bất ngờ từ Ngân hàng Trung ương Nhật Bản</a>
        </div>"#;
        let items = parse_fastbull_html(html, &src, 1_782_916_200);
        assert_eq!(items.len(), 1);
        assert!(items[0].article.title.starts_with("USD/JPY giảm mạnh"));
        assert_eq!(items[0].article.symbol, "USDJPY");
    }

    #[test]
    fn parses_rfc2822_and_iso_dates_across_offsets() {
        let (ts1, iso1) = parse_pub_date("Wed, 01 Jul 2026 10:00:00 -0400", 0);
        assert_eq!(iso1, "2026-07-01T14:00:00.000Z");
        assert_eq!(format_iso_utc(ts1), "2026-07-01T14:00:00.000Z");

        let (ts2, iso2) = parse_pub_date("2026-07-01T21:00:00+07:00", 0);
        assert_eq!(iso2, "2026-07-01T14:00:00.000Z");
        assert_eq!(ts1, ts2);
    }

    #[test]
    fn detects_symbols_and_deduplicates_jaccard() {
        assert_eq!(detect_symbol("Bitcoin rally surges past high", "FOREX"), "BTCUSD");
        assert_eq!(detect_symbol("EUR/USD breaks key support", "FOREX"), "EURUSD");
        assert_eq!(detect_symbol("Crude WTI oil inventory falls", "FOREX"), "WTIUSD");

        let a = mock_article("Gold price rises sharply ahead of FOMC decision");
        let b = mock_article("Gold price rises sharply ahead of FOMC decision now");
        let c = mock_article("EURUSD slips below 1.0700 support ahead of ECB");
        assert!(jaccard_similarity(&a.title, &b.title) > 0.60);
        let deduped = deduplicate_articles(vec![a, b, c], 0.60);
        assert_eq!(deduped.len(), 2);
    }

    #[test]
    fn extracts_html_article_excerpt_skipping_boilerplate() {
        let html = r#"
        <html><body>
          <p>Subscribe now for unlimited access.</p>
          <p>Gold traded above record highs on Wednesday as treasury yields fell after softer US inflation data.</p>
          <p>Traders increased bets on monetary easing in September according to futures pricing.</p>
        </body></html>"#;
        let (full, snippet) = extract_html_article_excerpt(html, 1500).expect("excerpt");
        assert!(!full.contains("Subscribe"));
        assert!(snippet.contains("Gold traded above"));
        assert!(snippet.contains("Traders increased bets"));
    }

    #[test]
    fn handles_malformed_utf8_and_overflow_dates_without_panic() {
        let now = 1_782_916_200i64;
        for bad in [
            "2026-07-0\u{00e9}T12:00Z",
            "2026-07-01T12:30:0\u{00e9}Z",
            "2026-07-01T12:00:00+1\u{00e9}2",
            "999999999999999-07-01T00:00:00Z",
            "Wed, 01 Jul 999999999999 00:00:00 GMT",
            "Wed, 01 Jul -5 00:00:00 GMT",
            "not-a-date-at-all",
        ] {
            let (ts, iso) = parse_pub_date(bad, now);
            assert_eq!(ts, now);
            assert_eq!(iso, format_iso_utc(now));
        }
    }

    #[test]
    fn parses_nested_fastbull_literal_lt_self_closing_p_and_atom_rel_links() {
        let fastbull_src = mock_source("fastbull_express", "fastbull", "FOREX");
        let nested_html = r#"
        <div class="news-list-wrapper">ignore wrapper only</div>
        <div class="news-list">
          <div class="meta"><span>09:30:00 Chia sẻ</span></div>
          <div class="body"><a href="/a">Fed rate cut lifts gold cleanly above key zone today</a></div>
        </div>"#;
        let fb_items = parse_fastbull_html(nested_html, &fastbull_src, 1_782_916_200);
        assert_eq!(fb_items.len(), 1);
        assert!(fb_items[0].article.title.starts_with("Fed rate cut lifts gold"));

        assert_eq!(clean_text("CPI &lt; 2.5% lifts XAUUSD &amp; stocks"), "CPI < 2.5% lifts XAUUSD & stocks");
        assert_eq!(clean_text("CPI < 2.5% lifts gold"), "CPI < 2.5% lifts gold");

        let html_with_sc = r#"
        <html><body>
          <p class="spacer"/>
          <p>First real article paragraph about gold breaking above resistance with strong volume inflow.</p>
          <p>Second detailed paragraph covering US treasury yields dropping sharply across the 10-year note.</p>
        </body></html>"#;
        let (full, _) = extract_html_article_excerpt(html_with_sc, 1500).expect("excerpt");
        assert!(full.contains("First real article paragraph"));

        let atom_src = SourceDef {
            key: "atom".to_string(),
            name: "Atom".to_string(),
            url: "https://feeds.example.com/fx/atom.xml".to_string(),
            source_type: "rss".to_string(),
            partition: "analysis".to_string(),
            category: "technical".to_string(),
            default_symbol: "FOREX".to_string(),
        };
        let atom = r#"<feed>
          <entry>
            <title>EUR/USD technical breakdown</title>
            <link rel="self" data-href="https://wrong.example.com" href="/wrong-self" />
            <link rel="alternate" href="/articles/eur-1" />
            <updated>2026-07-01T10:00:00Z</updated>
            <summary>Detailed summary with sufficient length exceeding thirty characters.</summary>
          </entry>
        </feed>"#;
        let parsed_atom = parse_rss_xml(atom.as_bytes(), &atom_src, 1_782_916_200);
        assert_eq!(parsed_atom.len(), 1);
        assert_eq!(parsed_atom[0].article.url, "https://feeds.example.com/articles/eur-1");
    }

    fn mock_article(title: &str) -> WebArticle {
        WebArticle {
            title: title.to_string(),
            full_content: None,
            url: "https://example.com".to_string(),
            resolved_url: None,
            source: "Test".to_string(),
            source_key: "test".to_string(),
            partition: "analysis".to_string(),
            category: "fundamental".to_string(),
            symbol: "FOREX".to_string(),
            snippet: title.to_string(),
            fetched_at: "2026-07-01T14:00:00.000Z".to_string(),
        }
    }
}
