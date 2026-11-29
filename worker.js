
const SOURCE_URL = "https://drop-primaveo.salesdrive.me/export/yml/export.yml?publicKey=nKa3Gr6PEqUc5ImGvUC61i_9E7oZ5H8KnPuFA8J-a5uM0LNTrwCP2PaucGE3Zim8-YT4_E7";

function removeEmojis(text) {
  return text.replace(
    /(?:\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?)*|\p{Emoji_Modifier}|\uFE0F)/gu,
    ""
  );
}

// Countries commonly written at the end of product titles update
const COUNTRIES = [
  "Польша", "Польщі", "Польщу", "Польша",
  "Китай", "Китаю", "Китае",
  "Германия", "Германии", "Німеччина",
  "Турция", "Туреччина",
  "Италия", "Італія",
  "Франция", "Франція",
  "Чехия", "Чехія",
  "Украина", "Україна",
  "Великобритания", "Англия",
  "Испания", "Іспанія",
  "Нидерланды", "Голландия",
  "Швеция", "Швеція",
  "США", "Америка",
  "Тайвань", "Тайвані",
  "Вьетнам", "В'єтнам",
  "Корея", "Япония", "Японія"
];

function removeCountry(title) {
  if (!title) return title;

  const countries = COUNTRIES.join("|");
  const countryPattern = new RegExp(
    `(?:\\s*[,;—–-]?\\s*\\(?\\s*(?:${countries})\\s*\\)?\\s*)$`,
    "i"
  );

  return title.replace(countryPattern, "").trim();
}

// Known brands extracted from product titles
const BRANDS = [
  "Bass Polska",
  "Funfit Garden",
  "Garden Line",
  "Primaveo",
  "LANDGRAF",
  "Landgraf",
  "Gordon",
  "Kanza",
  "Treviso",
  "Lagos",
  "Funit",
  "Fungit",
  "Kraft",
  "KraftDele",
  "KD",
  "Geko",
  "Humberg",
  "Hecht",
  "Powermat",
  "Dedra",
  "Mar-Pol",
  "Möller",
  "Moller",
  "Verk",
  "Malatec",
  "Neo Tools",
  "Nortberg",
  "Bradas",
  "Cellfast",
  "Verto",
  "Graphite",
  "Topex",
  "Yato",
  "Hortmasz",
  "Agro",
  "Garden",
  "GARDEN LINE",
  "BASS POLSKA"
];

function findBrand(title) {
  if (!title) return null;

  const sortedBrands = [...BRANDS].sort((a, b) => b.length - a.length);

  for (const brand of sortedBrands) {
    const regex = new RegExp(
      `(^|[^\\p{L}\\p{N}])${brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\p{L}\\p{N}]|$)`,
      "iu"
    );

    if (regex.test(title)) return brand;
  }

  return null;
}

function cleanTag(xml, tag, cleaner) {
  const pattern = new RegExp(
    `(<${tag}[^>]*>)([\\s\\S]*?)(</${tag}>)`,
    "gi"
  );

  return xml.replace(pattern, (match, open, content, close) => {
    return open + cleaner(content) + close;
  });
}

function cleanDescriptions(xml) {
  xml = cleanTag(xml, "description", removeEmojis);
  xml = cleanTag(xml, "description_ua", removeEmojis);
  return xml;
}

function cleanNames(xml) {
  xml = cleanTag(xml, "name", removeCountry);
  xml = cleanTag(xml, "name_ua", removeCountry);
  return xml;
}

// Adds a vendor tag to offers when a brand is detected.
// Existing vendor tags are not overwritten.
function addVendors(xml) {
  return xml.replace(/<offer\b[^>]*>[\s\S]*?<\/offer>/gi, (offer) => {
    if (/<vendor(?:\s[^>]*)?>[\s\S]*?<\/vendor>/i.test(offer)) {
      return offer;
    }

    const nameMatch = offer.match(/<name(?:\s[^>]*)?>([\s\S]*?)<\/name>/i);
    if (!nameMatch) return offer;

    const title = nameMatch[1]
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");

    const brand = findBrand(title);
    if (!brand) return offer;

    const vendorTag = `<vendor>${brand}</vendor>`;
    return offer.replace(/<\/offer>/i, vendorTag + "</offer>");
  });
}

export default {
  async fetch(request) {
    try {
      const response = await fetch(SOURCE_URL);

      if (!response.ok) {
        return new Response("Source feed error: " + response.status, {
          status: 502
        });
      }

      let xml = await response.text();

      // 1. Remove emojis from descriptions
      xml = cleanDescriptions(xml);

      // 2. Remove country of origin from product names
      xml = cleanNames(xml);

      // 3. Add manufacturer/brand to vendor field
      xml = addVendors(xml);

      return new Response(xml, {
        status: 200,
        headers: {
          "Content-Type": "application/xml; charset=UTF-8",
          "Cache-Control": "no-store"
        }
      });

    } catch (error) {
      return new Response("Feed processing error: " + error.message, {
        status: 500
      });
    }
  }
};
