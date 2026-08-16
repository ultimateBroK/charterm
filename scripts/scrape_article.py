#!/usr/bin/env python3
"""
Universal Article Scraper & Markdown Converter using Scrapling
=============================================================
Tự động cào nội dung bài viết từ Substack, Medium, blog cá nhân hoặc các trang báo,
tải toàn bộ hình ảnh độ phân giải cao về thư mục cục bộ và xuất ra định dạng Markdown
chuẩn xác 100%, bảo đảm tính toàn vẹn của nội dung và cấu trúc.

Cách sử dụng:
  pixi run python scripts/scrape_article.py https://viettalk.substack.com/p/ten-bai-viet
  pixi run python scripts/scrape_article.py --url https://... --slug custom-slug --images-dir public/images/blog
"""

import os
import sys
import re
import argparse
import urllib.request
import urllib.parse
from pathlib import Path
from bs4 import BeautifulSoup, NavigableString, Tag

try:
    from scrapling import Fetcher, StealthyFetcher
except ImportError:
    print("Error: 'scrapling' is not installed. Please install it or run via pixi.")
    sys.exit(1)


def remove_vietnamese_accents(text: str) -> str:
    """Chuyển đổi ký tự tiếng Việt có dấu sang không dấu chuẩn xác."""
    viet_map = {
        'à':'a','á':'a','ả':'a','ã':'a','ạ':'a','ă':'a','ằ':'a','ắ':'a','ẳ':'a','ẵ':'a','ặ':'a','â':'a','ầ':'a','ấ':'a','ẩ':'a','ẫ':'a','ậ':'a',
        'è':'e','é':'e','ẻ':'e','ẽ':'e','ẹ':'e','ê':'e','ề':'e','ế':'e','ể':'e','ễ':'e','ệ':'e',
        'ì':'i','í':'i','ỉ':'i','ĩ':'i','ị':'i',
        'ò':'o','ó':'o','ỏ':'o','õ':'o','ọ':'o','ô':'o','ồ':'o','ố':'o','ổ':'o','ỗ':'o','ộ':'o','ơ':'o','ờ':'o','ớ':'o','ở':'o','ỡ':'o','ợ':'o',
        'ù':'u','ú':'u','ủ':'u','ũ':'u','ụ':'u','ư':'u','ừ':'u','ứ':'u','ử':'u','ữ':'u','ự':'u',
        'ỳ':'y','ý':'y','ỷ':'y','ỹ':'y','ỵ':'y',
        'đ':'d',
        'À':'a','Á':'a','Ả':'a','Ã':'a','Ạ':'a','Ă':'a','Ằ':'a','Ắ':'a','Ẳ':'a','Ẵ':'a','Ặ':'a','Â':'a','Ầ':'a','Ấ':'a','Ẩ':'a','Ẫ':'a','Ậ':'a',
        'È':'e','É':'e','Ẻ':'e','Ẽ':'e','Ẹ':'e','Ê':'e','Ề':'e','Ế':'e','Ể':'e','Ễ':'e','Ệ':'e',
        'Ì':'i','Í':'i','Ỉ':'i','Ĩ':'i','Ị':'i',
        'Ò':'o','Ó':'o','Ỏ':'o','Õ':'o','Ọ':'o','Ô':'o','Ồ':'o','Ố':'o','Ổ':'o','Ỗ':'o','Ộ':'o','Ơ':'o','Ờ':'o','Ớ':'o','Ở':'o','Ỡ':'o','Ợ':'o',
        'Ù':'u','Ú':'u','Ủ':'u','Ũ':'u','Ụ':'u','Ư':'u','Ừ':'u','Ứ':'u','Ử':'u','Ữ':'u','Ự':'u',
        'Ỳ':'y','Ý':'y','Ỷ':'y','Ỹ':'y','Ỵ':'y',
        'Đ':'d'
    }
    return "".join(viet_map.get(c, c) for c in text)


def sanitize_slug(url_or_text: str) -> str:
    """Tạo slug an toàn từ URL hoặc tiêu đề bài viết (hỗ trợ tiếng Việt)."""
    # Nếu là URL, lấy phần pathname cuối
    parsed = urllib.parse.urlparse(url_or_text)
    path = parsed.path.strip("/")
    if path and ("http://" in url_or_text or "https://" in url_or_text):
        if "/p/" in path:
            slug = path.split("/p/")[-1].split("/")[0]
        else:
            slug = path.split("/")[-1]
    else:
        slug = url_or_text

    slug = remove_vietnamese_accents(slug)
    slug = re.sub(r"[^a-zA-Z0-9\-_]", "-", slug)
    slug = re.sub(r"-+", "-", slug).strip("-").lower()
    return slug or "article"


def get_best_image_url(img_tag: Tag) -> str:
    """Trích xuất URL ảnh gốc có độ phân giải cao nhất từ các CDN/proxy."""
    src = (
        img_tag.get("src")
        or img_tag.get("data-src")
        or img_tag.get("data-original")
        or img_tag.get("data-lazy-src")
        or ""
    )

    # Xử lý CDN Substack (substackcdn.com/image/fetch/...)
    if "substackcdn.com/image/fetch" in src:
        match = re.search(
            r"https%3A%2F%2Fsubstack-post-media\.s3\.amazonaws\.com%2Fpublic%2Fimages%2F[^&\s]+",
            src,
        )
        if match:
            return urllib.parse.unquote(match.group(0))

    # Xử lý srcset nếu src bị mờ / thumbnail
    srcset = img_tag.get("srcset", "")
    if srcset:
        candidates = [item.strip().split(" ")[0] for item in srcset.split(",") if item.strip()]
        if candidates:
            # Chọn URL cuối cùng (thường là độ phân giải cao nhất)
            src = candidates[-1]

    return src


def download_image(url: str, dest_path: Path) -> bool:
    """Tải hình ảnh về máy an toàn kèm User-Agent, tự động xử lý nền trắng nếu là ảnh trong suốt."""
    try:
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
            "Referer": "https://www.google.com/",
        }
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req, timeout=20) as resp:
            content = resp.read()
            if len(content) > 0:
                with open(dest_path, "wb") as f:
                    f.write(content)

                # Xử lý tự động chuyển ảnh trong suốt sang nền trắng chống tệp đen trong dark mode
                try:
                    from PIL import Image
                    im = Image.open(dest_path)
                    if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
                        im_rgba = im.convert("RGBA")
                        alpha = im_rgba.split()[-1]
                        min_alpha, _ = alpha.getextrema()
                        if min_alpha < 250:
                            white_bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
                            composite = Image.alpha_composite(white_bg, im_rgba)
                            composite.convert("RGB").save(dest_path, "PNG")
                except Exception:
                    pass

                return True
    except Exception as e:
        print(f"  [!] Cảnh báo không thể tải ảnh {url}: {e}")
    return False


class ArticleScraper:
    def __init__(
        self,
        url: str,
        slug: str = None,
        output_dir: str = "data/articles",
        images_dir: str = "public/images/blog",
        download_imgs: bool = True,
        use_stealth: bool = False,
    ):
        self.url = url
        self.slug = slug or sanitize_slug(url)
        self.output_dir = Path(output_dir)
        
        # Tự động cơ cấu thư mục ảnh riêng biệt theo slug bài viết
        base_img_path = Path(images_dir)
        if base_img_path.name == self.slug:
            self.images_dir = base_img_path
        else:
            self.images_dir = base_img_path / self.slug

        self.download_imgs = download_imgs
        self.use_stealth = use_stealth

        self.image_counter = 1
        self.image_map = {}
        self.meta = {}

    def fetch_page(self) -> str:
        """Tải trang web bằng Scrapling."""
        print(f"[*] Đang tải trang: {self.url}")
        if self.use_stealth:
            print("    Sử dụng chế độ StealthyFetcher...")
            page = StealthyFetcher.get(self.url)
        else:
            page = Fetcher.get(self.url)

        if page.status != 200:
            print(f"[!] Mã trạng thái HTTP: {page.status}")

        html = page.body.decode("utf-8") if isinstance(page.body, bytes) else str(page.body)
        return html

    def extract_article(self, soup: BeautifulSoup) -> tuple[str, str, Tag]:
        """Xác định tiêu đề, phụ đề và vùng chứa nội dung chính."""
        # 1. Trích xuất tiêu đề
        title = ""
        for selector in [
            ("h1", {"class": "post-title"}),
            ("h1", {"class": re.compile(r"title", re.I)}),
            ("h1", {}),
            ("title", {}),
        ]:
            tag = soup.find(selector[0], selector[1]) if selector[1] else soup.find(selector[0])
            if tag and tag.get_text(strip=True):
                title = tag.get_text(strip=True)
                break
        if not title:
            title = self.slug.replace("-", " ").title()

        # 2. Trích xuất phụ đề / mô tả
        subtitle = ""
        for selector in [
            ("h3", {"class": "subtitle"}),
            ("h2", {"class": "subtitle"}),
            ("div", {"class": "subtitle"}),
            ("p", {"class": re.compile(r"subtitle|description|excerpt", re.I)}),
        ]:
            tag = soup.find(selector[0], selector[1])
            if tag and tag.get_text(strip=True):
                subtitle = tag.get_text(strip=True)
                break

        # 3. Xác định container nội dung bài viết
        content_container = (
            soup.find("div", class_="available-content")
            or soup.find("div", class_="body markup")
            or soup.find("div", class_="post-content")
            or soup.find("div", class_="entry-content")
            or soup.find("div", class_=re.compile(r"article-content|post-body|main-content", re.I))
            or soup.find("article")
            or soup.find("main")
        )

        if not content_container:
            # Fallback nếu không tìm thấy container đặc thù
            content_container = soup.body

        return title, subtitle, content_container

    def node_to_markdown(self, node) -> str:
        """Chuyển đổi từng thẻ HTML sang Markdown định dạng chuẩn GFM."""
        if isinstance(node, NavigableString):
            return str(node)

        if not isinstance(node, Tag):
            return ""

        classes = node.get("class", [])
        if isinstance(classes, str):
            classes = classes.split()

        # Bỏ qua các thành phần rác: form subscribe, nút like/share, popup, quảng cáo
        ignored_keywords = [
            "subscribe-form",
            "subscribe-widget",
            "post-footer",
            "comments-section",
            "share-dialog",
            "like-button",
            "modal",
            "advertisement",
            "ad-container",
        ]
        if any(kw in c.lower() for kw in ignored_keywords for c in classes) and "caption" not in " ".join(classes):
            return ""

        tag_name = node.name.lower()

        # Heading (H1 - H6)
        if tag_name in ["h1", "h2", "h3", "h4", "h5", "h6"]:
            level = int(tag_name[1])
            text = "".join(self.node_to_markdown(c) for c in node.children).strip()
            if not text:
                return ""
            return f"\n\n{'#' * level} {text}\n\n"

        # Paragraph
        elif tag_name == "p":
            inner = "".join(self.node_to_markdown(c) for c in node.children).strip()
            if not inner:
                return ""
            return f"\n\n{inner}\n\n"

        # Blockquote
        elif tag_name == "blockquote":
            inner = "".join(self.node_to_markdown(c) for c in node.children).strip()
            if not inner:
                return ""
            lines = inner.split("\n")
            quoted = "\n".join(f"> {line}" for line in lines)
            return f"\n\n{quoted}\n\n"

        # List (ul, ol)
        elif tag_name in ["ul", "ol"]:
            items = []
            is_ol = tag_name == "ol"
            idx = 1
            for li in node.find_all("li", recursive=False):
                li_text = "".join(self.node_to_markdown(c) for c in li.children).strip()
                if li_text:
                    prefix = f"{idx}. " if is_ol else "- "
                    items.append(f"{prefix}{li_text}")
                    idx += 1
            return "\n\n" + "\n".join(items) + "\n\n"

        elif tag_name == "li":
            return "".join(self.node_to_markdown(c) for c in node.children)

        # Định dạng chữ
        elif tag_name in ["strong", "b"]:
            text = "".join(self.node_to_markdown(c) for c in node.children)
            return f"**{text}**"

        elif tag_name in ["em", "i"]:
            text = "".join(self.node_to_markdown(c) for c in node.children)
            return f"*{text}*"

        elif tag_name == "code":
            text = "".join(self.node_to_markdown(c) for c in node.children)
            return f"`{text}`"

        elif tag_name == "pre":
            text = node.get_text()
            return f"\n\n```\n{text}\n```\n\n"

        elif tag_name == "a":
            href = node.get("href", "#")
            text = "".join(self.node_to_markdown(c) for c in node.children).strip()
            if not text:
                return ""
            return f"[{text}]({href})"

        # Xử lý hình ảnh (figure, img, caption)
        elif tag_name == "figure" or "captioned-image-container" in classes or "image-link" in classes:
            img_tag = node.find("img")
            if not img_tag:
                return "".join(self.node_to_markdown(c) for c in node.children)

            caption_tag = node.find("figcaption") or node.find(class_=re.compile(r"caption", re.I))
            caption_text = caption_tag.get_text(strip=True) if caption_tag else img_tag.get("alt", "")

            src = get_best_image_url(img_tag)
            if not src or "avatar" in src or "spacer" in src:
                return ""

            local_src = self.handle_image(src)
            md_img = f"\n\n![{caption_text}]({local_src})\n"
            if caption_text:
                md_img += f"*{caption_text}*\n\n"
            return md_img

        elif tag_name == "img":
            src = get_best_image_url(node)
            if not src or "avatar" in src or "spacer" in src:
                return ""
            caption_text = node.get("alt", "")
            local_src = self.handle_image(src)
            md_img = f"\n\n![{caption_text}]({local_src})\n\n"
            return md_img

        elif tag_name == "hr":
            return "\n\n---\n\n"

        elif tag_name == "br":
            return "\n"

        else:
            return "".join(self.node_to_markdown(c) for c in node.children)

    def handle_image(self, src: str) -> str:
        """Tải ảnh và sinh đường dẫn tương đối cục bộ."""
        if not self.download_imgs:
            return src

        if src in self.image_map:
            return self.image_map[src]

        # Xác định đuôi file
        ext = ".jpg"
        src_lower = src.lower()
        if ".png" in src_lower:
            ext = ".png"
        elif ".webp" in src_lower:
            ext = ".webp"
        elif ".svg" in src_lower:
            ext = ".svg"
        elif ".gif" in src_lower:
            ext = ".gif"

        if self.image_counter == 1:
            filename = f"cover{ext}"
        else:
            filename = f"fig-{self.image_counter:02d}{ext}"

        dest_path = self.images_dir / filename
        self.images_dir.mkdir(parents=True, exist_ok=True)

        print(f"  [+] Đang tải ảnh #{self.image_counter:02d}: {self.slug}/{filename} ...", end="", flush=True)
        success = download_image(src, dest_path)
        if success:
            file_size_kb = round(os.path.getsize(dest_path) / 1024, 1)
            print(f" [OK] ({file_size_kb} KB)")
            local_url = f"/images/blog/{self.slug}/{filename}"
            self.image_map[src] = local_url
        else:
            print(" [Failed]")
            self.image_map[src] = src

        self.image_counter += 1
        return self.image_map[src]

    def split_and_save_parts(self, title: str, subtitle: str, full_md: str) -> list[Path]:
        """Tự động phát hiện các phần (P1, P2, Phần 1, Chapter 1...) và xuất thành các file lẻ + index.md."""
        # Pattern nhận diện tiêu đề phần:
        # # P1: Tân thế giới, # Phần 1: ..., ## Part 2: ..., # P3 ..., ## Chương 4...
        part_pattern = re.compile(
            r'^(?:#|##)\s*(?:P|Phần|Chương|Part|Episode|Tập)\s*(\d+)[:.\-]?\s*(.*)$',
            re.MULTILINE | re.IGNORECASE
        )

        matches = list(part_pattern.finditer(full_md))
        if len(matches) < 2:
            return []

        article_folder = self.output_dir / self.slug
        article_folder.mkdir(parents=True, exist_ok=True)

        parts_info = []
        created_files = []

        print(f"\n[*] Phát hiện {len(matches)} phần trong bài viết. Đang tự động chia nhỏ vào: {article_folder.resolve()}")

        for i, match in enumerate(matches):
            part_num = match.group(1)
            part_title = match.group(2).strip() or f"Phần {part_num}"
            start_pos = match.start()
            end_pos = matches[i + 1].start() if i + 1 < len(matches) else len(full_md)

            part_body = full_md[start_pos:end_pos].strip()

            # Tạo slug cho phần: p1-tan-the-gioi.md
            part_slug_raw = sanitize_slug(part_title)
            filename = f"p{part_num}-{part_slug_raw}.md"
            part_file = article_folder / filename

            # Trích xuất các tiêu đề phụ (h2, h3) để tạo mục lục cho index.md
            sub_headings = []
            for line in part_body.split("\n"):
                h_match = re.match(r'^(#{2,3})\s+(.*)$', line)
                if h_match and not line.strip().startswith(match.group(0).strip()):
                    level = len(h_match.group(1))
                    h_text = h_match.group(2).strip()
                    if not re.match(r'^(?:P|Phần|Chương|Part)\s*\d+', h_text, re.I):
                        indent = "  " * (level - 2)
                        sub_headings.append(f"{indent}- {h_text}")

            # Ghi file từng phần
            part_content = f"# {title}\n\n"
            if subtitle:
                part_content += f"*{subtitle}*\n\n---\n\n"
            part_content += f"{part_body}\n"

            with open(part_file, "w", encoding="utf-8") as f:
                f.write(part_content)

            created_files.append(part_file)
            parts_info.append({
                "num": part_num,
                "title": part_title,
                "filename": filename,
                "sub_headings": sub_headings,
                "char_count": len(part_content),
            })
            print(f"  [✓] Phần {part_num}: {filename} ({len(part_content):,} ký tự)")

        # Tạo file index.md làm trang mục lục điều hướng
        index_content = f"# {title}\n\n"
        if subtitle:
            index_content += f"*{subtitle}*\n\n---\n\n"

        index_content += "## Mục lục\n\n"
        for p in parts_info:
            index_content += f"### [Phần {p['num']}: {p['title']}](./{p['filename']})\n\n"
            if p["sub_headings"]:
                index_content += "\n".join(p["sub_headings"][:25])
                index_content += "\n\n"

        index_content += "---\n\n"
        index_content += "## Bản đầy đủ (một file)\n\n"
        index_content += f"File gốc: [`{self.slug}.md`](../{self.slug}.md)\n"

        index_file = article_folder / "index.md"
        with open(index_file, "w", encoding="utf-8") as f:
            f.write(index_content)
        created_files.append(index_file)
        print(f"  [✓] Đã tạo file mục lục điều hướng: index.md")

        return created_files

    def run(self) -> str:
        """Thực thi toàn bộ quy trình cào, chuyển đổi và ghi file Markdown."""
        html_content = self.fetch_page()
        soup = BeautifulSoup(html_content, "html.parser")

        title, subtitle, content_div = self.extract_article(soup)
        print(f"[✓] Đã tìm thấy bài viết: '{title}'")
        if subtitle:
            print(f"    Phụ đề: '{subtitle}'")

        # Duyệt qua các phần tử cấp cao nhất của content_div
        md_chunks = []
        for child in content_div.children:
            chunk = self.node_to_markdown(child)
            if chunk.strip():
                md_chunks.append(chunk.strip())

        # Ghép thành Markdown hoàn chỉnh
        full_md = f"# {title}\n\n"
        if subtitle:
            full_md += f"*{subtitle}*\n\n---\n\n"

        full_md += "\n\n".join(md_chunks)
        full_md = re.sub(r"\n{3,}", "\n\n", full_md).strip() + "\n"

        # Ghi ra file tổng hợp
        self.output_dir.mkdir(parents=True, exist_ok=True)
        output_file = self.output_dir / f"{self.slug}.md"
        with open(output_file, "w", encoding="utf-8") as f:
            f.write(full_md)

        # Tự động chia phần nếu có cấu trúc đa phần
        split_files = self.split_and_save_parts(title, subtitle, full_md)

        print("\n" + "=" * 60)
        print(f"[✓] HOÀN TẤT XUẤT BÀI VIẾT:")
        print(f"  - File tổng hợp: {output_file.resolve()}")
        if split_files:
            print(f"  - Thư mục phần lẻ: {(self.output_dir / self.slug).resolve()} ({len(split_files)} files)")
        print(f"  - Thư mục hình ảnh: {self.images_dir.resolve()} ({len(self.image_map)} ảnh)")
        print(f"  - Tổng số ký tự: {len(full_md):,}")
        return str(output_file)


def split_local_file(input_path: Path, output_dir: Path | None = None) -> list[Path]:
    """Chia nhỏ một file Markdown đã có sẵn trên máy thành các phần con và index.md."""
    if not input_path.exists():
        print(f"[!] Lỗi: File không tồn tại: {input_path}")
        sys.exit(1)

    slug = sanitize_slug(input_path.stem)
    full_md = input_path.read_text(encoding="utf-8")

    # Trích xuất title và subtitle từ đầu file nếu có
    title = slug.replace("-", " ").title()
    subtitle = ""
    lines = full_md.splitlines()
    for line in lines[:10]:
        if line.startswith("# ") and not title:
            title = line[2:].strip()
        elif line.startswith("*") and line.endswith("*") and not subtitle:
            subtitle = line.strip("*").strip()

    target_output_dir = output_dir or input_path.parent
    scraper = ArticleScraper(
        url="",
        slug=slug,
        output_dir=str(target_output_dir),
    )
    return scraper.split_and_save_parts(title, subtitle, full_md)


def main():
    parser = argparse.ArgumentParser(
        description="Universal Article Scraper, Markdown Converter & Section Splitter (Powered by Scrapling)"
    )
    parser.add_argument(
        "target",
        nargs="?",
        help="Đường link URL cần cào HOẶC đường dẫn file .md cục bộ cần chia phần",
    )
    parser.add_argument(
        "-u", "--url",
        dest="url_opt",
        help="URL bài viết cần cào (Substack, Medium, v.v.)",
    )
    parser.add_argument(
        "-f", "--file",
        dest="file_opt",
        help="Đường dẫn file .md cục bộ cần chia phần",
    )
    parser.add_argument(
        "-s", "--slug",
        help="Tùy chỉnh slug cho tên file markdown và tiền tố ảnh (mặc định trích từ URL)",
    )
    parser.add_argument(
        "-o", "--output-dir",
        default="data/articles",
        help="Thư mục lưu file Markdown (mặc định: data/articles)",
    )
    parser.add_argument(
        "-i", "--images-dir",
        default="public/images/blog",
        help="Thư mục tải và lưu hình ảnh (mặc định: public/images/blog)",
    )
    parser.add_argument(
        "--no-images",
        action="store_true",
        help="Không tải ảnh về máy, giữ nguyên link ảnh trực tuyến",
    )
    parser.add_argument(
        "--stealth",
        action="store_true",
        help="Sử dụng StealthyFetcher để vượt rào cản bot/Cloudflare",
    )

    args = parser.parse_args()
    target = args.target or args.url_opt or args.file_opt

    if not target:
        parser.print_help()
        print("\n[!] Lỗi: Vui lòng cung cấp URL bài viết hoặc file .md cần xử lý.")
        sys.exit(1)

    target_path = Path(target)
    # Nếu là file markdown cục bộ đã có sẵn
    if (target.endswith(".md") or target_path.is_file()) and not target.startswith("http"):
        print(f"[*] Đang xử lý chia phần từ file cục bộ: {target_path.resolve()}")
        out_dir = Path(args.output_dir) if args.output_dir != "data/articles" else target_path.parent
        split_local_file(target_path, out_dir)
        return

    # Nếu là URL
    scraper = ArticleScraper(
        url=target,
        slug=args.slug,
        output_dir=args.output_dir,
        images_dir=args.images_dir,
        download_imgs=not args.no_images,
        use_stealth=args.stealth,
    )
    scraper.run()


if __name__ == "__main__":
    main()
