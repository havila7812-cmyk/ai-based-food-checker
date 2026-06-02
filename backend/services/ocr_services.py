import re
import shutil
from pathlib import Path

import pytesseract
from PIL import Image, ImageFilter, ImageOps
from pytesseract import TesseractNotFoundError


def _resolve_tesseract_cmd() -> str | None:
    path_cmd = shutil.which("tesseract")
    if path_cmd:
        return path_cmd

    candidates = [
        Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe"),
        Path(r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe"),
        Path.home() / "AppData" / "Local" / "Programs" / "Tesseract-OCR" / "tesseract.exe",
    ]

    for candidate in candidates:
        if candidate.exists():
            return str(candidate)

    return None


tesseract_cmd = _resolve_tesseract_cmd()
if tesseract_cmd:
    pytesseract.pytesseract.tesseract_cmd = tesseract_cmd


def _prep_variants(img: Image.Image) -> list[Image.Image]:
    gray = ImageOps.grayscale(img)
    enhanced = ImageOps.autocontrast(gray)
    sharpened = enhanced.filter(ImageFilter.SHARPEN)
    binary = enhanced.point(lambda x: 255 if x > 145 else 0)

    variants: list[Image.Image] = []
    for base in [enhanced, sharpened, binary]:
        variants.append(base)
        variants.append(base.resize((base.width * 2, base.height * 2)))
    return variants


def extract_text(image_path: str) -> str:
    image = Image.open(image_path).convert("RGB")
    width, height = image.size

    left_panel = image.crop((0, 0, max(1, width // 3), height))
    right_panel = image.crop((max(1, width * 2 // 3), 0, width, height))

    # Fast-pass candidates first; full brute-force is expensive for packed mode.
    full_variants = _prep_variants(image)
    left_variants = _prep_variants(left_panel)
    right_variants = _prep_variants(right_panel)

    fast_candidates = [
        full_variants[0],
        full_variants[1],
        left_variants[0],
        right_variants[0],
    ]
    fallback_candidates = [*full_variants, *left_variants, *right_variants]

    fast_configs = ["--oem 3 --psm 6", "--oem 3 --psm 4"]
    fallback_configs = ["--oem 3 --psm 6", "--oem 3 --psm 11", ""]
    fast_lang_options = ["deu+eng+fra", "deu+eng", "eng"]
    fallback_lang_options = ["deu+eng+fra", "eng"]

    best_text = ""

    def _has_ingredients_marker(text: str) -> bool:
        return re.search(r"(ingredients|ingr[eé]dients|zutaten)\s*[:\-]?", text, flags=re.IGNORECASE) is not None

    try:
        # Phase 1: fast scan with early stop.
        for candidate in fast_candidates:
            for lang in fast_lang_options:
                for config in fast_configs:
                    try:
                        text = pytesseract.image_to_string(candidate, config=config, lang=lang)
                    except pytesseract.TesseractError:
                        continue
                    if len(text.strip()) > len(best_text.strip()):
                        best_text = text
                    if _has_ingredients_marker(text) and len(text.strip()) >= 120:
                        return text

        # Phase 2: fallback only if fast scan failed to find ingredients section.
        for candidate in fallback_candidates:
            for lang in fallback_lang_options:
                for config in fallback_configs:
                    try:
                        text = pytesseract.image_to_string(candidate, config=config, lang=lang)
                    except pytesseract.TesseractError:
                        continue
                    if len(text.strip()) > len(best_text.strip()):
                        best_text = text
                    if _has_ingredients_marker(text) and len(text.strip()) >= 160:
                        return text
    except TesseractNotFoundError as exc:
        raise RuntimeError(
            "Tesseract OCR is not installed or not on PATH. Install Tesseract and ensure tesseract.exe is available."
        ) from exc

    return best_text


def clean_ingredients(raw_list: list[str]) -> list[str]:
    cleaned: list[str] = []

    # Mapping of common non-English/misspelled ingredient names to English
    ingredient_normalization = {
        "zucar": "sugar",
        "zucker": "sugar",
        "sucre": "sugar",
        "kakao": "cocoa",
        "kakaomasse": "cocoa mass",
        "kakaobutter": "cocoa butter",
        "weizenmehl": "wheat flour",
        "magermilchpulver": "skimmed milk powder",
        "pflanzliche fette": "vegetable fats",
        "molkenerzeugnis": "whey product",
        "glukosesirup": "glucose syrup",
        "butterreinfett": "butterfat",
        "fettarmer kakao": "low-fat cocoa",
        "emulgator lecithine": "emulsifier lecithin",
        "lecithine": "lecithin",
        "backtriebmittel natriumearbonate": "raising agent sodium carbonate",
        "natriumcarbonate": "sodium carbonate",
        "palm": "palm oil",
        "shea": "shea butter",
        # Add more mappings as needed
    }

    noise_markers = {
        "nahrwert",
        "nutrition",
        "informations",
        "informationen",
        "energie",
        "kcal",
        "kj",
        "portion",
        "par portion",
        "fragen",
        "www",
        "frankfurt",
        "deutschland",
        "consumer services",
        "mindestens",
        "haltbar",
        "lagerhinweis",
        "conservation",
        "rainforest",
        "mehr erfahren",
        "unter ra",
        "org",
        "glucdes",
        "graisses",
        "triegel",
        "bare",
    }

    known_tokens = [
        "zucker",
        "weizenmehl",
        "magermilchpulver",
        "kakaomasse",
        "pflanzliche fette",
        "kakaobutter",
        "molkenerzeugnis",
        "glukosesirup",
        "butterreinfett",
        "fettarmer kakao",
        "emulgator lecithine",
        "backtriebmittel natriumearbonate",
        "lecithine",
        "palm",
        "shea",
    ]

    for item in raw_list:
        item = item.lower()
        item = re.sub(r"[^a-zA-ZÀ-ÿ ]", "", item)
        item = re.sub(r"\s+", " ", item).strip()

        # Normalize common OCR artifacts.
        item = re.sub(r"^a\s+kakao$", "kakao", item)
        item = re.sub(r"^fettarmer\s*$", "", item)
        item = re.sub(r"\bnatriumearbonate\b", "natriumcarbonate", item)

        # Normalize to English if mapping exists
        normalized_item = ingredient_normalization.get(item, item)

        if any(marker in normalized_item for marker in noise_markers):
            continue

        # Ingredient entries are usually short noun phrases.
        if len(normalized_item.split()) > 6:
            continue

        # Skip leading single-letter OCR fragments except known valid forms.
        if re.match(r"^[a-z]\s+", normalized_item) and normalized_item not in {"e nummer"}:
            continue

        if len(normalized_item) > 2 and normalized_item not in {
            "ingredients",
            "ingrédients",
            "zutaten",
            "contains",
            "may contain",
            "enthalt",
            "enthält",
        }:
            token_hits = [token for token in known_tokens if token in normalized_item]
            if len(token_hits) >= 2:
                cleaned.extend(token_hits)
            else:
                cleaned.append(normalized_item)

    # Deduplicate while preserving order.
    seen: set[str] = set()
    unique: list[str] = []
    for item in cleaned:
        if item not in seen:
            seen.add(item)
            unique.append(item)

    return unique


def extract_ingredients(ocr_text: str) -> list[str]:
    text = re.sub(r"\s+", " ", ocr_text)

    marker_match = re.search(r"(ingredients|ingrédients|zutaten)\s*[:\-]?", text, flags=re.IGNORECASE)
    if not marker_match:
        return []

    # Work on a local window around the ingredients section to avoid whole-label noise.
    window = text[marker_match.end(): marker_match.end() + 550]
    window = re.split(
        r"(?:hast du fragen|plus d'informations|www\.|mindestens haltbar|lagerhinweis|conservation|n[aä]hrwert|nutrition)",
        window,
        maxsplit=1,
        flags=re.IGNORECASE,
    )[0]

    # Extract text after ingredients marker in EN/DE/FR labels.
    ingredients_match = re.search(
        r"\s*(.*?)(contains\s*[:\-]|may contain\s*[:\-]|enth[aä]lt\s*[:\-]|kann spuren|allergen|$)",
        window,
        flags=re.IGNORECASE,
    )

    if not ingredients_match:
        return []

    ingredients_blob = ingredients_match.group(1)
    parts = re.split(r",|;|\.|\(|\)", ingredients_blob)
    return clean_ingredients(parts)


def extract_relevant_ocr_text(ocr_text: str, window: int = 700) -> str:
    normalized = re.sub(r"\s+", " ", ocr_text).strip()
    marker = re.search(r"(ingredients|ingrédients|zutaten)\s*[:\-]?", normalized, flags=re.IGNORECASE)
    if not marker:
        return ocr_text.strip()

    start = marker.start()
    end = min(len(normalized), marker.end() + window)
    snippet = normalized[start:end].strip()
    snippet = re.split(
        r"(?:hast du fragen|plus d'informations|www\.|mindestens haltbar|lagerhinweis|conservation|nestl[ée])",
        snippet,
        maxsplit=1,
        flags=re.IGNORECASE,
    )[0].strip()

    # Remove typical nutrition table remnants and OCR garbage from the displayed snippet.
    snippet = re.sub(r"\b\d+[\d,./%]*\b", " ", snippet)
    snippet = re.sub(r"\b(kj|kcal|energie|graisses|glucdes|portion|pro|pour)\b", " ", snippet, flags=re.IGNORECASE)
    snippet = re.sub(r"\s+", " ", snippet).strip(" ,;.-")
    return snippet


def extract_allergens_from_text(text: str) -> list[str]:
    normalized = re.sub(r"\s+", " ", text.lower())
    contains: list[str] = []

    match_contains = re.search(r"(?:contains|enth[aä]lt)\s*:\s*(.*?)(?:may contain|kann spuren|nutrition|n[aä]hrwert|$)", normalized)
    if match_contains:
        line = match_contains.group(1)
        contains += [i.strip() for i in re.split(r",|\.|;", line) if i.strip()]

    match_may_contain = re.search(r"(?:may contain|kann spuren(?: von)?)\s*:?\s*(.*?)(?:nutrition|n[aä]hrwert|$)", normalized)
    if match_may_contain:
        line = match_may_contain.group(1)
        contains += [i.strip() for i in re.split(r",|\.|;", line) if i.strip()]

    return clean_ingredients(contains)


def extract_product_name(ocr_text: str) -> str:
    brand_patterns = [
        (r"\bkit\s*kat\b", "KITKAT"),
        (r"\bnescaf[eé]\b", "NESCAFE"),
        (r"\bmaggi\b", "MAGGI"),
    ]
    for pattern, name in brand_patterns:
        if re.search(pattern, ocr_text, flags=re.IGNORECASE):
            return name

    lines = [line.strip() for line in ocr_text.splitlines() if line.strip()]
    if not lines:
        return ""

    noise_words = {
        "nahrwert",
        "nutrition",
        "informations",
        "informationen",
        "energie",
        "pro",
        "portion",
        "kj",
        "kcal",
        "fragen",
        "mindestens",
        "haltbar",
        "conservation",
    }

    cleaned_lines: list[str] = []
    for line in lines[:12]:
        cleaned = re.sub(r"[^a-zA-Z0-9\s-]", " ", line)
        cleaned = re.sub(r"\s+", " ", cleaned).strip()
        if not cleaned or len(cleaned) < 3:
            continue
        lowered = cleaned.lower()
        if any(word in lowered for word in noise_words):
            continue
        if len(cleaned.split()) > 6:
            continue
        if re.search(r"\d", cleaned) and len(cleaned) < 8:
            continue
        if any(x in lowered for x in ["ingredients", "zutaten", "contains", "ingrédients"]):
            continue
        if cleaned and len(cleaned) >= 3:
            cleaned_lines.append(cleaned)
        if len(cleaned_lines) >= 2:
            break

    candidate = " ".join(cleaned_lines[:2]).strip()
    candidate = re.sub(r"\b(ingredients|contains|may contain|nutrition)\b.*$", "", candidate, flags=re.IGNORECASE).strip()
    return candidate


def check_allergy(ingredients: list[str], contains_list: list[str], user_allergies: list[str]) -> dict:
    found: list[str] = []
    combined = ingredients + contains_list

    alias_map = {
        "milk": ["milk", "milch", "magermilchpulver", "molkenerzeugnis", "butterreinfett", "milchschokolade"],
        "wheat": ["wheat", "weizen", "weizenmehl"],
        "soy": ["soy", "soja", "lecithin", "lecithine", "sojalecithin"],
        "peanut": ["peanut", "erdnuss", "arachis"],
        "nuts": ["nuts", "nuss", "nüsse", "haselnuss", "mandel", "almond"],
        "citrus": ["citrus", "lime", "lemon", "orange", "mandarin", "grapefruit"],
        "berries": ["berries", "berry", "strawberry", "blueberry", "raspberry", "blackberry"],
        "tropical fruit": ["tropical fruit", "banana", "mango", "pineapple", "papaya"],
        "pome fruits": ["pome fruits", "apple", "pear", "quince"],
        "stone fruits": ["stone fruits", "peach", "plum", "apricot", "cherry"],
        "melon": ["melon", "watermelon", "cantaloupe", "honeydew"],
        "nightshades": ["nightshades", "tomato", "bell pepper", "pepper", "aubergine", "eggplant"],
        "gourd vegetables": ["gourd vegetables", "cucumber", "bitter gourd", "squash", "zucchini"],
        "root vegetables": ["root vegetables", "carrot", "beet", "beetroot", "radish", "turnip"],
        "leafy vegetables": ["leafy vegetables", "spinach", "lettuce", "kale", "cabbage"],
        "cruciferous vegetables": ["cruciferous vegetables", "broccoli", "cauliflower", "cabbage", "kale"],
        "red meat": ["red meat", "meat", "beef", "lamb", "pork"],
        "gluten grains": ["gluten grains", "bread", "wheat", "barley", "rye", "oats", "gluten"],
        "protein mix": ["protein mix", "protein"],
    }

    for allergy in user_allergies:
        token = allergy.lower().strip()
        if not token:
            continue
        needles = alias_map.get(token, [token])
        for item in combined:
            if any(needle in item for needle in needles):
                found.append(token)
                break

    unique = sorted(set(found))
    return {
        "matched_allergens": unique,
        "is_allergy_risk": len(unique) > 0,
    }
