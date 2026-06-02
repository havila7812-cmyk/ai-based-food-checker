export const ALLERGY_GROUPS = [
  {
    label: "Dairy",
    items: ["milk", "cheese", "butter", "yogurt", "cream"],
  },
  {
    label: "Nuts & Peanuts",
    items: ["nuts", "peanuts", "almonds", "cashews", "walnuts", "hazelnuts"],
  },
  {
    label: "Grains & Gluten",
    items: ["wheat", "gluten", "barley", "rye", "oats"],
  },
  {
    label: "Protein",
    items: ["egg", "fish", "shellfish", "shrimp", "crab", "meat", "beef"],
  },
  {
    label: "Seeds",
    items: ["sesame", "chia seeds", "sunflower seeds", "pumpkin seeds", "flax seeds"],
  },
  {
    label: "Spices",
    items: ["cumin", "mustard seeds", "coriander", "fenugreek", "paprika"],
  },
  {
    label: "Plant Proteins",
    items: ["soy", "tofu", "tempeh", "edamame"],
  },
  {
    label: "Fruits",
    items: ["citrus", "berries", "tropical fruit", "pome fruits", "stone fruits", "melon", "fruit mix"],
  },
  {
    label: "Vegetables",
    items: ["nightshades", "gourd vegetables", "root vegetables", "leafy vegetables", "cruciferous vegetables", "vegetable mix"],
  },
  {
    label: "Protein Foods",
    items: ["fish", "red meat", "beef", "dairy", "gluten grains", "protein mix"],
  },
];

export const ALLERGIES = [...new Set(ALLERGY_GROUPS.flatMap((group) => group.items))];

const hasAny = (text, words) => words.some((w) => text.includes(w));

export function getXAIExplanation(status) {
  if (status === "fresh") {
    return "Model focused on uniform color and consistent texture with fewer decay spots.";
  }
  if (status === "spoiled") {
    return "Model detected discoloration, patchy dark regions, and texture irregularities linked to spoilage.";
  }
  return "Model used visual texture and color cues to estimate freshness.";
}

export function getHealthInsights(data) {
  const insights = [];
  const mode = String(data?.selectedMode || data?.mode || "").toLowerCase();
  const freshness = Number(data?.freshness ?? 0);
  const status = String(data?.status || "").toLowerCase();
  const food = data?.food || data?.product_name || "this item";

  if (mode === "unpacked") {
    if (status === "fresh" || freshness > 70) {
      insights.push("Fresh and safe to eat now if handled hygienically.");
      insights.push(`${food} likely retains better nutrient quality at this stage.`);
      insights.push("Good option for digestion and immunity support in a balanced meal.");
    } else {
      insights.push("Likely spoiled. Avoid consumption.");
      insights.push("Risk of food poisoning, vomiting, diarrhea, and stomach infection.");
      insights.push("Discard safely and clean contact surfaces.");
    }
    return insights;
  }

  const ingredients = Array.isArray(data?.ingredients) ? data.ingredients : [];
  const contains = Array.isArray(data?.contains) ? data.contains : [];
  const joined = [...ingredients, ...contains].join(" ").toLowerCase();

  if (!joined) {
    insights.push("Packed item detected, but ingredients were unclear. Re-scan a clearer label image.");
    return insights;
  }

  if (hasAny(joined, ["sugar", "glucose", "fructose", "corn syrup", "zucker"])) {
    insights.push("High sugar content may raise diabetes and weight-gain risk if consumed frequently.");
  }
  if (hasAny(joined, ["fat", "palm oil", "vegetable oil", "hydrogenated", "shortening"])) {
    insights.push("High fat/oil content may increase cholesterol and cardiovascular risk over time.");
  }
  if (/\be\d{2,4}\b/.test(joined) || hasAny(joined, ["preservative", "stabilizer", "emulsifier", "additive"])) {
    insights.push("Contains additives/preservatives. Prefer moderation and whole-food alternatives.");
  }
  if (!insights.length) {
    insights.push("No major high-risk ingredient pattern detected from the visible label text.");
  }

  return insights;
}

export function getFoodScore(data) {
  const mode = String(data?.selectedMode || data?.mode || "").toLowerCase();
  const status = String(data?.status || "").toLowerCase();
  const freshness = Number(data?.freshness ?? 0);

  if (mode === "unpacked") {
    if (status === "spoiled") return 2.0;
    return Math.max(3.5, Math.min(9.8, Number((freshness / 10).toFixed(1))));
  }

  const insights = getHealthInsights(data);
  const penalty = insights.filter((x) => x.toLowerCase().includes("risk") || x.toLowerCase().includes("high") || x.toLowerCase().includes("additives")).length;
  return Math.max(3.0, Number((8.5 - penalty * 1.2).toFixed(1)));
}

export function getFreshnessDisplay(data) {
  const mode = String(data?.selectedMode || data?.mode || "").toLowerCase();
  const status = String(data?.status || "").toLowerCase();
  const freshness = Number(data?.freshness);

  if (Number.isFinite(freshness) && freshness > 0) {
    return `${freshness.toFixed(2)}%`;
  }

  if (mode === "unpacked") {
    if (status === "fresh") {
      const confidence = Number(data?.confidence);
      if (Number.isFinite(confidence) && confidence > 0) return `${confidence.toFixed(2)}%`;
      return "90.00%";
    }
    if (status === "spoiled") {
      const confidence = Number(data?.confidence);
      if (Number.isFinite(confidence) && confidence > 0) return `${Math.max(0, 100 - confidence).toFixed(2)}%`;
      return "10.00%";
    }
  }

  return "n/a";
}

export function getShelfLifeEstimate(data) {
  const mode = String(data?.selectedMode || data?.mode || "").toLowerCase();
  const status = String(data?.status || "").toLowerCase();
  const food = String(data?.food || data?.product_name || "food").toLowerCase();

  if (mode === "packed") return 7;
  if (status === "spoiled") return 0;

  if (food.includes("strawberry") || food.includes("berry")) return 2;
  if (food.includes("fish") || food.includes("meat") || food.includes("beef")) return 1;
  if (food.includes("banana") || food.includes("tomato")) return 3;
  if (food.includes("bread")) return 4;
  return 3;
}

export function getInsectRisk(data) {
  const food = String(data?.food || data?.product_name || "food").toLowerCase();
  const status = String(data?.status || "").toLowerCase();

  if (status === "spoiled") {
    return {
      insects: ["fruit flies", "house flies", "ants"],
      why: "Spoiled food emits stronger odor compounds and moisture that rapidly attract insects.",
    };
  }

  if (food.includes("strawberry") || food.includes("banana") || food.includes("apple")) {
    return {
      insects: ["fruit flies", "ants"],
      why: "Natural fruit sugars and residues attract insects when food is left exposed.",
    };
  }

  if (food.includes("fish") || food.includes("meat") || food.includes("beef")) {
    return {
      insects: ["house flies", "blow flies"],
      why: "Protein-rich foods produce odor quickly at room temperature, attracting flies.",
    };
  }

  return {
    insects: ["ants", "flies"],
    why: "Exposed food particles and moisture attract insects over time.",
  };
}
