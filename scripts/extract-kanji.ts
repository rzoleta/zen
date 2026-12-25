import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { DOMParser } from "@xmldom/xmldom";

const source = "https://www.edrdg.org/pub/Nihongo/kanjidic2.xml.gz";
const assets = "apps/mobile/src/assets";

async function extractKanji() {
  const deck: { words: { word: string }[] } = JSON.parse(
    readFileSync(`${assets}/deck/kaishi.json`, "utf8"),
  );
  const kanji = new Set(
    deck.words.flatMap(
      ({ word }) => word.match(/\p{Unified_Ideograph}/gu) ?? [],
    ),
  );

  const response = await fetch(source);
  if (!response.ok)
    throw new Error(`KANJIDIC2 download failed: ${response.status}`);
  const xml = gunzipSync(await response.arrayBuffer()).toString("utf8");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const meanings: Record<string, string> = {};

  for (const entry of doc.getElementsByTagName("character")) {
    const literal = entry.getElementsByTagName("literal")[0]?.textContent;
    if (!literal || !kanji.has(literal)) continue;

    // KANJIDIC2 omits m_lang for English meanings.
    meanings[literal] = Array.from(entry.getElementsByTagName("meaning"))
      .filter((node) => !node.hasAttribute("m_lang"))
      .map((node) => node.textContent)
      .join(", ");
  }

  const missing = [...kanji].filter((character) => !meanings[character]);
  if (missing.length)
    throw new Error(`Missing kanji meanings: ${missing.join("")}`);

  const date = doc.getElementsByTagName("date_of_creation")[0]?.textContent;
  writeFileSync(
    `${assets}/kanji-meanings.json`,
    JSON.stringify({ source: "KANJIDIC2", date, meanings }, null, 2) + "\n",
  );
  console.log(`Extracted ${kanji.size} kanji from KANJIDIC2 (${date}).`);
}

void extractKanji();
