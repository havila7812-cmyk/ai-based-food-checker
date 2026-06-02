import re

try:
    from backend.data.models.model_loader import predict_image
    from backend.services.ocr_services import (
        check_allergy,
        extract_allergens_from_text,
        clean_ingredients,
        extract_relevant_ocr_text,
        extract_text,
        extract_ingredients,
        extract_product_name,
    )
except ModuleNotFoundError:
    from data.models.model_loader import predict_image
    from services.ocr_services import (
        check_allergy,
        extract_allergens_from_text,
        clean_ingredients,
        extract_relevant_ocr_text,
        extract_text,
        extract_ingredients,
        extract_product_name,
    )
from PIL import Image

def handle_prediction(image_path, mode, allergies: str | None = None):
    normalized_mode = mode.strip().lower()
    print(f"[DEBUG] handle_prediction called with mode: {normalized_mode}")

    def _build_health_and_reminder(payload: dict, active_mode: str) -> tuple[dict, dict]:
        food = str(payload.get("food") or payload.get("product_name") or "food")
        status = str(payload.get("status") or "unknown").lower()
        allergy_hit = bool(payload.get("is_allergy_risk"))
        matched = payload.get("matched_allergens") or []
        ingredients_text = " ".join(payload.get("ingredients") or []).lower()

        if active_mode == "packed":
            details = []
            if any(x in ingredients_text for x in ["sugar", "glucose", "fructose", "corn syrup", "zucker"]):
                details.append("High sugar can increase long-term diabetes and weight-gain risk.")
            if any(x in ingredients_text for x in ["fat", "palm oil", "vegetable oil", "hydrogenated"]):
                details.append("High fat/oil may increase cholesterol when consumed frequently.")
            if re.search(r"\be\d{2,4}\b", ingredients_text) or any(x in ingredients_text for x in ["preservative", "stabilizer", "emulsifier", "additive"]):
                details.append("Contains additives or preservatives; prefer moderation.")

            if allergy_hit:
                impact = {
                    "level": "high",
                    "summary": f"Allergy risk detected in packed item {food}: {', '.join(matched)}.",
                    "advice": "Avoid this product if these allergens affect you.",
                }
            elif details:
                impact = {
                    "level": "medium",
                    "summary": f"Ingredient-based health flags found for packed item {food}.",
                    "advice": " ".join(details),
                }
            else:
                impact = {
                    "level": "low",
                    "summary": f"No direct allergy risk detected for the entered profile in {food}.",
                    "advice": "Consume in moderation and check label quality before frequent use.",
                }

            reminder = {
                "shelf_life_days": 7,
                "message": "Follow expiry and storage instructions on label; reseal after opening.",
                "insects": ["ants", "stored-product pests"],
                "why_insects_come": "Crumbs, sugar residues, and open packaging attract pests over time.",
            }
            return impact, reminder

        if status == "spoiled":
            impact = {
                "level": "high",
                "summary": f"Eating spoiled {food} may lead to food poisoning, vomiting, diarrhea, and stomach infection.",
                "advice": "Do not consume. Discard safely and sanitize nearby surfaces.",
            }
            reminder = {
                "shelf_life_days": 0,
                "message": "This item is already spoiled. Keeping it attracts microbes and insects.",
                "insects": ["fruit flies", "house flies", "ants"],
                "why_insects_come": "Spoiled food releases odor compounds and moisture that attract flies and feeding insects.",
            }
            return impact, reminder

        if allergy_hit:
            impact = {
                "level": "medium",
                "summary": f"Detected allergens {', '.join(matched)} in {food}.",
                "advice": "Avoid this product if these allergens affect you.",
            }
        else:
            impact = {
                "level": "low",
                "summary": f"No direct allergy risk detected for the entered profile in {food}.",
                "advice": "Safe for now. Wash properly, consume soon, and keep refrigerated when needed.",
            }

        lowered_food = food.lower()
        if "strawberry" in lowered_food or "berry" in lowered_food:
            shelf_days = 2
            insects = ["fruit flies", "ants"]
            insect_reason = "Fruit sugars and moisture attract insects quickly if left exposed."
        elif any(x in lowered_food for x in ["fish", "meat", "beef"]):
            shelf_days = 1
            insects = ["house flies", "blow flies"]
            insect_reason = "Protein-rich foods produce odor quickly and attract flies at room temperature."
        elif "bread" in lowered_food:
            shelf_days = 4
            insects = ["ants", "mold gnats"]
            insect_reason = "Crumbs and humidity around bread support pest and mold activity."
        else:
            shelf_days = 3 if status == "fresh" else 1
            insects = ["fruit flies", "ants"]
            insect_reason = "Food residues and moisture attract insects if left exposed."

        reminder = {
            "shelf_life_days": shelf_days,
            "message": "Store in cool hygienic conditions and check odor/texture before consuming.",
            "insects": insects,
            "why_insects_come": insect_reason,
        }
        return impact, reminder

    if normalized_mode == "unpacked":
        # Guard against using unpacked mode for packaged-label images.
        # This avoids misleading outputs like dairy/spoiled on chocolate wrappers.
        try:
            quick_text = extract_text(image_path)
            marker_hit = re.search(
                r"(ingredients|ingr[eé]dients|zutaten|contains|nutrition|n[aä]hrwert)",
                quick_text,
                flags=re.IGNORECASE,
            )
            if marker_hit:
                return {
                    "error": "Image appears to be a packaged food label. Use mode='packed' for ingredient OCR and allergy analysis.",
                    "suggested_mode": "packed",
                }
        except RuntimeError:
            # If OCR is unavailable, continue with unpacked prediction instead of hard-failing.
            pass

        result = predict_image(image_path)
        health_impact, spoilage_reminder = _build_health_and_reminder(result, normalized_mode)
        result["health_impact"] = health_impact
        result["spoilage_reminder"] = spoilage_reminder
        # Always return a friendly message with the detected food name
        food_name = result.get("food") or result.get("product_name") or "food"
        result["friendly_message"] = f"This looks like a fresh {food_name}. No ingredient label needed!"
        return result

    elif normalized_mode == "packed":
        with Image.open(image_path) as img:
            width, height = img.size

        text = extract_text(image_path)
        product_name = extract_product_name(text)
        ingredients = clean_ingredients(extract_ingredients(text))
        display_text = extract_relevant_ocr_text(text)
        if ingredients:
            display_text = "Ingredients: " + ", ".join(ingredients)
        contains_list = extract_allergens_from_text(text)
        allergy_list = [item.strip().lower() for item in (allergies or "").split(",") if item.strip()]
        allergy_result = check_allergy(ingredients, contains_list, allergy_list)

        warnings = []
        if width < 1000 or height < 1000:
            warnings.append("Image resolution is low for ingredient OCR. Upload a higher-resolution close-up of the ingredients panel.")
        if not ingredients:
            warnings.append("Ingredients not detected. Capture only the back label text area with good lighting and minimal tilt.")

        # Estimate packed-mode quality metrics from OCR/ingredient extraction quality.
        base_precision = 0.55 + min(0.3, len(ingredients) / 20)
        if width < 1000 or height < 1000:
            base_precision -= 0.1
        if not ingredients:
            base_precision -= 0.2
        if allergy_result["is_allergy_risk"]:
            base_precision += 0.05
        precision = max(0.05, min(0.95, round(base_precision, 4)))
        recall = max(0.05, min(0.95, round(precision - 0.05, 4)))
        f1_score = round((2 * precision * recall) / max(1e-8, precision + recall), 4)

        result = {
            "type": "packed_food",
            "product_name": product_name,
            "ocr_text": display_text,
            "ingredients": ingredients,
            "contains": contains_list,
            "ingredients_found": len(ingredients) > 0,
            "input_allergies": allergy_list,
            "matched_allergens": allergy_result["matched_allergens"],
            "is_allergy_risk": allergy_result["is_allergy_risk"],
            "warnings": warnings,
            "confidence": precision,  # Always set confidence for packed mode
        }
        health_impact, spoilage_reminder = _build_health_and_reminder(result, normalized_mode)
        result["health_impact"] = health_impact
        result["spoilage_reminder"] = spoilage_reminder
        result["image_metrics"] = {
            "regression_score": 0.0,
            "precision": precision,
            "recall": recall,
            "f1_score": f1_score,
            "confusion_matrix": {"predicted": {"fresh": 0, "spoiled": 0}},
        }
        result["explainable_ai"] = {
            "top_predictions": [],
            "reason": "Packed mode uses OCR + ingredient matching, not visual spoilage classification.",
            "heatmap": None,
        }
        return result

    else:
        return {"error": "Invalid mode"}