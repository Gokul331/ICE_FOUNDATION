#!/usr/bin/env python3
"""Fill missing college website, logo_url, and notes in an Excel workbook.

Install dependencies with:
    python -m pip install openpyxl requests beautifulsoup4 ddgs

Run from the repository root:
    python3 "frontend/python enrich_colleges.py" merged_colleges.xlsx merged_colleges_filled.xlsx

Use --limit N for a small trial, --no-web to use cached results and generate notes
without live searches, and --delay SECONDS to control search pacing. Existing cell
values are preserved; uncertain website matches are left blank. Lookup progress
is cached in enrich_cache.json and a Lookup Log worksheet is written to the output.
"""

import argparse
from importlib.util import find_spec
import json
import re
import sys
import tempfile
import time
from pathlib import Path
from urllib.parse import urljoin, urlparse

import openpyxl
import requests
from bs4 import BeautifulSoup


CACHE_FILE = Path("enrich_cache.json")
USER_AGENT = {
    "User-Agent": (
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
    )
}
BLOCKED_DOMAINS = {
    "careers360.com", "collegedunia.com", "shiksha.com", "getmyuni.com",
    "collegedekho.com", "collegebatch.com", "targetstudy.com", "wikipedia.org",
    "facebook.com", "instagram.com", "linkedin.com", "youtube.com", "twitter.com",
    "x.com", "justdial.com", "indiamart.com", "sulekha.com", "naukri.com",
    "facultyplus.com", "universitydunia.com", "edufever.com", "zollege.in",
    "studyguideindia.com", "topuniversities.com", "nirfindia.org", "aicte-india.org",
    "annauniv.edu", "tneaonline.org", "unom.ac.in", "ugc.gov.in", "yellowpages.in",
    "mapsofindia.com", "google.com", "bing.com", "duckduckgo.com", "pinterest.com",
    "quora.com", "glassdoor.co.in", "indeed.com", "ipfs.aleph.im", "wikimapia.org",
}
STOPWORDS = {
    "college", "of", "and", "the", "for", "in", "arts", "science", "sciences",
    "engineering", "technology", "women", "womens", "men", "institute", "university",
    "government", "govt", "polytechnic", "tamil", "nadu", "campus",
}


def build_notes(name, institution_type, university, district):
    """Build notes from workbook fields and established admission-route rules."""
    name_upper = (name or "").upper()
    university = (university or "").strip()
    institution_type = (institution_type or "").strip()
    district = (district or "").strip().title()

    description = institution_type or "Institution"
    if institution_type and "university" not in institution_type.lower():
        description += " institution"
    if university:
        description += f" affiliated to {university}"
    if district:
        description += f", located in {district} district, Tamil Nadu"
    description += "."

    university_lower = university.lower()
    is_engineering = any(
        word in name_upper for word in ("ENGINEERING", "TECHNOLOGY", "TECHNICAL")
    )
    is_polytechnic = (
        "POLYTECHNIC" in name_upper
        or "directorate of technical education" in university_lower
    )
    is_arts_science = any(
        word in name_upper for word in ("ARTS", "SCIENCE", "COMMERCE")
    )
    is_government = institution_type in ("Government", "Govt aided")

    if is_polytechnic:
        admission = (
            "Diploma admission is through the Tamil Nadu polytechnic admission "
            "process (tndte.gov.in)."
        )
    elif is_engineering and "anna university" in university_lower:
        admission = (
            "B.E./B.Tech admission is through TNEA counselling "
            "(tneaonline.org); check the college's TNEA code there."
        )
    elif is_arts_science and is_government:
        admission = (
            "UG admission is through TNGASA online applications "
            "(tngasa.in) for government and aided arts & science colleges."
        )
    elif is_arts_science:
        admission = "UG admission is through direct application to the college; see its website."
    else:
        admission = "Check the college website for current admission details."
    return f"{description} {admission}"


def signature_tokens(name):
    tokens = re.findall(r"[a-z0-9]+", name.lower())
    return [token for token in tokens if token not in STOPWORDS and len(token) > 2]


def acronym(name):
    words = re.findall(r"[A-Za-z]+", name)
    excluded = {"of", "and", "the", "for"}
    return "".join(word[0].lower() for word in words if word.lower() not in excluded)


def host_of(url):
    host = urlparse(url).netloc.lower()
    return host[4:] if host.startswith("www.") else host


def is_blocked(host):
    return any(host == domain or host.endswith("." + domain) for domain in BLOCKED_DOMAINS)


def score_result(name, url, title):
    host = host_of(url)
    if not host or is_blocked(host):
        return 0.0
    tokens = signature_tokens(name)
    if not tokens:
        return 0.0

    host_text = re.sub(r"[^a-z0-9]", "", host)
    title_text = (title or "").lower()
    host_hits = sum(token in host_text for token in tokens)
    title_hits = sum(token in title_text for token in tokens)
    score = 0.6 * (host_hits / len(tokens)) + 0.4 * (title_hits / len(tokens))

    name_acronym = acronym(name)
    if len(name_acronym) >= 3 and name_acronym in host_text:
        score += 0.4
    if host.endswith((".ac.in", ".edu.in", ".edu", ".org.in", ".gov.in")):
        score += 0.1
    return min(score, 1.0)


def find_website(name, district, delay, retries=3):
    from ddgs import DDGS

    query = f"{name} {district} Tamil Nadu official website"
    results = []
    last_error = None
    for attempt in range(retries):
        try:
            results = DDGS().text(query, max_results=10) or []
            break
        except Exception as error:
            last_error = error
            if attempt + 1 < retries:
                time.sleep(delay * (attempt + 2))
    else:
        raise RuntimeError(f"Web search failed after {retries} attempts") from last_error

    best_score, best_url = 0.0, None
    for result in results:
        url = result.get("href") or result.get("url") or ""
        score = score_result(name, url, result.get("title", ""))
        if score > best_score:
            best_score, best_url = score, url

    if best_url and best_score >= 0.5:
        parsed = urlparse(best_url)
        if parsed.scheme in {"http", "https"} and parsed.netloc:
            return f"{parsed.scheme}://{parsed.netloc}/", round(best_score, 2)
    return None, round(best_score, 2)


def get(url, **kwargs):
    return requests.get(
        url,
        headers=USER_AGENT,
        timeout=15,
        allow_redirects=True,
        **kwargs,
    )


def looks_like_image(url):
    try:
        with get(url, stream=True) as response:
            content_type = response.headers.get("content-type", "").lower()
            image_extension = urlparse(url).path.lower().endswith(
                (".png", ".jpg", ".jpeg", ".svg", ".webp", ".gif", ".ico")
            )
            return response.status_code == 200 and (
                content_type.startswith("image") or image_extension
            )
    except requests.RequestException:
        return False


def extract_logo_candidates(html, base_url):
    """Return possible logo URLs, preferring logo images in the page header."""
    soup = BeautifulSoup(html, "html.parser")
    candidates = []

    images = []
    for image in soup.find_all("img"):
        source = image.get("src") or image.get("data-src") or ""
        if not source or source.startswith("data:"):
            continue
        description = " ".join(
            [
                " ".join(image.get("class") or []),
                image.get("id") or "",
                source,
                image.get("alt") or "",
            ]
        ).lower()
        if "logo" in description and "sprite" not in description:
            in_header = bool(image.find_parent(["header", "nav"]))
            images.append((0 if in_header else 1, urljoin(base_url, source)))
    candidates.extend((url, "img-logo") for _, url in sorted(images))

    og_image = soup.find("meta", attrs={"property": "og:image"})
    if og_image and og_image.get("content"):
        candidates.append((urljoin(base_url, og_image["content"]), "og:image"))

    for rel in ("apple-touch-icon", "icon", "shortcut icon"):
        for link in soup.find_all(
            "link",
            rel=lambda value: value and rel in " ".join(value).lower(),
        ):
            if link.get("href"):
                candidates.append((urljoin(base_url, link["href"]), "icon"))

    candidates.append((urljoin(base_url, "/favicon.ico"), "favicon"))
    seen = set()
    unique_candidates = []
    for url, source in candidates:
        if url not in seen:
            seen.add(url)
            unique_candidates.append((url, source))
    return unique_candidates


def find_logo(site_url):
    try:
        response = get(site_url)
        response.raise_for_status()
    except requests.RequestException as error:
        return None, f"homepage-error:{type(error).__name__}"

    for url, source in extract_logo_candidates(response.text, response.url)[:8]:
        if looks_like_image(url):
            return url, source
    return None, "no-logo-found"


def load_cache(cache_file):
    if not cache_file.exists():
        return {}
    try:
        cache = json.loads(cache_file.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise RuntimeError(f"Cannot read cache file {cache_file}: {error}") from error
    if not isinstance(cache, dict):
        raise RuntimeError(f"Cache file {cache_file} must contain a JSON object")
    return cache


def save_cache(cache, cache_file):
    cache_file.parent.mkdir(parents=True, exist_ok=True)
    cache_file.write_text(json.dumps(cache, indent=1), encoding="utf-8")


def is_empty(value):
    return value is None or (isinstance(value, str) and not value.strip())


def parse_args():
    parser = argparse.ArgumentParser(
        description="Fill missing website, logo_url, and notes in a college workbook."
    )
    parser.add_argument("input", type=Path, help="Source .xlsx workbook")
    parser.add_argument("output", type=Path, help="Destination .xlsx workbook")
    parser.add_argument("--limit", type=int, default=0, help="Process at most N unique colleges")
    parser.add_argument(
        "--no-web",
        action="store_true",
        help="Skip live lookups; apply cached results and generate notes",
    )
    parser.add_argument("--delay", type=float, default=1.5, help="Seconds between searches")
    parser.add_argument("--cache", type=Path, default=CACHE_FILE, help="Lookup cache path")
    args = parser.parse_args()

    if args.limit < 0:
        parser.error("--limit cannot be negative")
    if args.delay < 0:
        parser.error("--delay cannot be negative")
    if args.input.resolve() == args.output.resolve():
        parser.error("Input and output must be different files")
    return args


def main():
    args = parse_args()
    try:
        workbook = openpyxl.load_workbook(args.input)
    except (OSError, openpyxl.utils.exceptions.InvalidFileException) as error:
        raise SystemExit(f"Cannot open input workbook {args.input}: {error}") from error

    if "All Colleges" not in workbook.sheetnames:
        raise SystemExit("Missing worksheet: All Colleges")
    worksheet = workbook["All Colleges"]
    headers = [cell.value for cell in worksheet[1]]
    columns = {header: index + 1 for index, header in enumerate(headers) if header}
    required = (
        "name", "district", "institution_type", "university",
        "website", "logo_url", "notes",
    )
    for header in required:
        if header not in columns:
            raise SystemExit(f"Missing column: {header}")

    rows = []
    for row_number in range(2, worksheet.max_row + 1):
        value = lambda header: worksheet.cell(row_number, columns[header]).value
        name = value("name")
        if is_empty(name):
            continue
        rows.append(
            {
                "row": row_number,
                "name": str(name).strip(),
                "district": str(value("district") or "").strip(),
                "institution_type": value("institution_type"),
                "university": value("university"),
                "website": value("website"),
                "logo": value("logo_url"),
                "notes": value("notes"),
            }
        )

    unique = {}
    for row in rows:
        unique.setdefault((row["name"], row["district"]), row)
    keys = list(unique)
    if args.limit:
        keys = keys[: args.limit]
    target_keys = set(keys)

    cache = load_cache(args.cache)
    if not args.no_web:
        if find_spec("ddgs") is None:
            raise SystemExit(
                "Web lookups require ddgs. Install it with "
                "'python -m pip install ddgs' or pass --no-web."
            )

        for index, key in enumerate(keys, 1):
            cache_key = f"{key[0]}|{key[1]}"
            if cache_key in cache:
                continue
            name, district = key
            try:
                website, score = find_website(name, district, args.delay)
                logo, logo_source = (None, "no-website")
                if website:
                    logo, logo_source = find_logo(website)
                cache[cache_key] = {
                    "website": website,
                    "score": score,
                    "logo": logo,
                    "logo_source": logo_source,
                }
                print(
                    f"[{index}/{len(keys)}] {name} ({district}) -> "
                    f"{website} score={score} logo={logo_source}"
                )
            except Exception as error:
                print(
                    f"Warning: lookup failed for {name} ({district}): {error}",
                    file=sys.stderr,
                )
            if index % 10 == 0:
                save_cache(cache, args.cache)
            time.sleep(args.delay)
        save_cache(cache, args.cache)

    lookup_log = []
    filled = {"website": 0, "logo_url": 0, "notes": 0}
    selected_cache_keys = {f"{name}|{district}" for name, district in target_keys}
    for row in rows:
        cache_key = f"{row['name']}|{row['district']}"
        info = cache.get(cache_key, {}) if cache_key in selected_cache_keys else {}
        row_number = row["row"]

        if is_empty(row["website"]) and info.get("website"):
            worksheet.cell(row_number, columns["website"]).value = info["website"]
            filled["website"] += 1
        if is_empty(row["logo"]) and info.get("logo"):
            worksheet.cell(row_number, columns["logo_url"]).value = info["logo"]
            filled["logo_url"] += 1
        if is_empty(row["notes"]) and cache_key in selected_cache_keys:
            worksheet.cell(row_number, columns["notes"]).value = build_notes(
                row["name"],
                row["institution_type"],
                row["university"],
                row["district"],
            )
            filled["notes"] += 1

        lookup_log.append(
            [
                row["name"],
                row["district"],
                info.get("website"),
                info.get("score"),
                info.get("logo"),
                info.get("logo_source"),
            ]
        )

    if "Lookup Log" in workbook.sheetnames:
        del workbook["Lookup Log"]
    log_sheet = workbook.create_sheet("Lookup Log")
    log_sheet.append(
        ["name", "district", "website_found", "match_score", "logo_found", "logo_source"]
    )
    for entry in lookup_log:
        log_sheet.append(entry)

    args.output.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = None
    try:
        with tempfile.NamedTemporaryFile(
            dir=args.output.parent,
            prefix=f".{args.output.stem}.",
            suffix=args.output.suffix or ".xlsx",
            delete=False,
        ) as temporary:
            temporary_path = Path(temporary.name)
        workbook.save(temporary_path)
        temporary_path.replace(args.output)
    finally:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink()

    print("\nDone. Cells filled:", filled)
    print("Saved to", args.output)
    print("Tip: sort the 'Lookup Log' sheet by match_score to review weakest matches first.")


if __name__ == "__main__":
    main()