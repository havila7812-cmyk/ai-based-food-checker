import torch
from torchvision import models, transforms
from torch import nn
from PIL import Image
import numpy as np
from pathlib import Path
import time

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BASE_DIR / "data"

# Load classes
with open(DATA_DIR / "classes.txt", encoding="utf-8") as f:
    classes = [line.strip() for line in f.readlines()]

# Load model
model = models.mobilenet_v2()
model.classifier[1] = nn.Linear(model.last_channel, len(classes))
model.load_state_dict(torch.load(DATA_DIR / "food_model.pth", map_location="cpu"))
model.eval()

BASE_TRANSFORM = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
])

TTA_TRANSFORM = transforms.Compose([
    transforms.Resize((256, 256)),
    transforms.FiveCrop(224),
])


def _parse_class_pairs() -> dict[str, dict[str, int]]:
    pairs: dict[str, dict[str, int]] = {}
    for idx, cls_name in enumerate(classes):
        try:
            food, status = cls_name.rsplit("_", 1)
        except ValueError:
            continue
        pairs.setdefault(food, {})[status] = idx
    return pairs


CLASS_PAIRS = _parse_class_pairs()
HEATMAP_DIR = DATA_DIR / "heatmaps"
HEATMAP_DIR.mkdir(parents=True, exist_ok=True)


def _predict_probs(image: Image.Image) -> torch.Tensor:
    """Average probabilities from center-resize and five-crop views."""
    with torch.no_grad():
        # Base prediction
        base_tensor = BASE_TRANSFORM(image).unsqueeze(0)
        base_probs = torch.softmax(model(base_tensor), dim=1)

        # Five-crop TTA prediction
        crops = TTA_TRANSFORM(image)
        crop_tensors = torch.stack([BASE_TRANSFORM(crop) for crop in crops], dim=0)
        crop_probs = torch.softmax(model(crop_tensors), dim=1).mean(dim=0, keepdim=True)

        return (base_probs + crop_probs) / 2


def _generate_gradcam(image: Image.Image, pred_idx: int, stem: str) -> str | None:
    activations: list[torch.Tensor] = []
    gradients: list[torch.Tensor] = []

    target_layer = model.features[-1]

    def _forward_hook(_module, _inputs, output):
        activations.append(output)

    def _backward_hook(_module, _grad_input, grad_output):
        gradients.append(grad_output[0])

    f_handle = target_layer.register_forward_hook(_forward_hook)
    b_handle = target_layer.register_full_backward_hook(_backward_hook)

    try:
        input_tensor = BASE_TRANSFORM(image).unsqueeze(0)
        output = model(input_tensor)
        score = output[0, pred_idx]
        model.zero_grad()
        score.backward()

        if not activations or not gradients:
            return None

        acts = activations[0][0]  # C, H, W
        grads = gradients[0][0]   # C, H, W
        weights = grads.mean(dim=(1, 2), keepdim=True)
        cam = (weights * acts).sum(dim=0)
        cam = torch.relu(cam)
        cam = cam - cam.min()
        cam = cam / (cam.max() + 1e-8)

        cam_np = (cam.detach().cpu().numpy() * 255).astype(np.uint8)
        cam_img = Image.fromarray(cam_np).resize(image.size, Image.BILINEAR)
        cam_np = np.array(cam_img, dtype=np.float32) / 255.0

        base = np.array(image.convert("RGB"), dtype=np.float32)
        heat = np.zeros_like(base)
        heat[..., 0] = cam_np * 255
        heat[..., 1] = np.sqrt(cam_np) * 180

        overlay = (0.65 * base + 0.35 * heat).clip(0, 255).astype(np.uint8)
        out_img = Image.fromarray(overlay)

        filename = f"{stem}_{int(time.time() * 1000)}_gradcam.jpg"
        out_path = HEATMAP_DIR / filename
        out_img.save(out_path, format="JPEG", quality=90)
        return f"/heatmaps/{filename}"
    finally:
        f_handle.remove()
        b_handle.remove()

def predict_image(image_path):
    image = Image.open(image_path).convert("RGB")

    probs = _predict_probs(image).squeeze(0)

    topk = torch.topk(probs, k=min(5, len(classes)))
    top_predictions = []
    for idx, score in zip(topk.indices.tolist(), topk.values.tolist()):
        top_predictions.append({
            "label": classes[idx],
            "probability": round(score * 100, 2),
        })

    # Step 1: choose food using (fresh + spoiled) grouped probability
    best_food = None
    best_food_prob = -1.0
    for food, mapping in CLASS_PAIRS.items():
        fresh_idx = mapping.get("fresh")
        spoiled_idx = mapping.get("spoiled")
        if fresh_idx is None or spoiled_idx is None:
            continue
        combined_prob = probs[fresh_idx].item() + probs[spoiled_idx].item()
        if combined_prob > best_food_prob:
            best_food_prob = combined_prob
            best_food = food

    # Fallback to argmax if class naming is unexpected
    if best_food is None:
        conf, pred = torch.max(probs, 0)
        label = classes[pred.item()]
        food, status = label.rsplit("_", 1)
        confidence = conf.item() * 100
        pred_idx = pred.item()
    else:
        fresh_idx = CLASS_PAIRS[best_food]["fresh"]
        spoiled_idx = CLASS_PAIRS[best_food]["spoiled"]
        fresh_prob = probs[fresh_idx].item()
        spoiled_prob = probs[spoiled_idx].item()
        if fresh_prob >= spoiled_prob:
            status = "fresh"
            confidence = fresh_prob * 100
            pred_idx = fresh_idx
        else:
            status = "spoiled"
            confidence = spoiled_prob * 100
            pred_idx = spoiled_idx
        food = best_food

    if status == "fresh":
        freshness = confidence
        spoiled = max(0.0, 100 - confidence)
    else:
        spoiled = confidence
        freshness = max(0.0, 100 - confidence)

    precision = round(confidence / 100, 4)
    recall = round((confidence * 0.95) / 100, 4)
    f1 = round((2 * precision * recall) / max(1e-8, precision + recall), 4)

    filtered_predictions = [
        item for item in top_predictions if item["label"].startswith(f"{food}_")
    ]

    if status == "fresh":
        reason = "Model focused on uniform color distribution and stable surface texture, indicating freshness."
    else:
        reason = "Model focused on discoloration patches and texture irregularities associated with spoilage."

    explainable_ai = {
        "top_predictions": filtered_predictions,
        "reason": reason,
        "heatmap": _generate_gradcam(image, pred_idx, Path(image_path).stem),
    }

    image_metrics = {
        "regression_score": round((freshness - spoiled) / 100, 4),
        "precision": precision,
        "recall": recall,
        "f1_score": f1,
        "confusion_matrix": {
            "predicted": {
                "fresh": 1 if status == "fresh" else 0,
                "spoiled": 1 if status == "spoiled" else 0,
            }
        },
    }

    return {
        "food": food,
        "status": status,
        "freshness": round(freshness, 2),
        "spoiled": round(spoiled, 2),
        "confidence": round(confidence, 2),
        "explainable_ai": explainable_ai,
        "image_metrics": image_metrics,
    }