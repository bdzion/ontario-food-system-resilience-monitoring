/** Indicators linked to each threat and worked example. */
export const LINKED: Record<string, { cards: string[]; rivers?: string[]; hay?: string[] }> = {
  forage: { cards: ["crop_hay_on", "fipi_feed_on", "fed_steer"], rivers: ["02HJ001", "02FF002"], hay: ["Peterborough", "Kawartha Lakes", "Huron", "Ontario"] },
  grain: { cards: ["crop_corn_on", "corn_cash", "diesel_tor"] },
  produce: { cards: ["cpi_fresh_veg_on", "usdcad", "diesel_tor"] },
  dairy: { cards: ["milk_on", "foodmfg_on"] },
  north: { cards: ["cpi_all_tb", "gasoline_tb", "food_insecurity_on"], rivers: ["02AB006"] },
};

/** Order in which threats and timelines are shown. */
export const THREAT_ORDER = ["forage", "grain", "produce", "dairy", "north"] as const;
