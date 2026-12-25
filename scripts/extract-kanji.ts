import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { DOMParser } from "@xmldom/xmldom";

const source = "https://www.edrdg.org/pub/Nihongo/kanjidic2.xml.gz";
const assets = "apps/mobile/src/assets";
const dictionary = `${assets}/kanji-meanings.json`;

async function extractKanji() {
  const { meanings: curated }: { meanings: Record<string, string> } =
    JSON.parse(readFileSync(dictionary, "utf8"));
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
    const options = Array.from(entry.getElementsByTagName("meaning"))
      .filter((node) => !node.hasAttribute("m_lang"))
      .map((node) => node.textContent);

    // Keep the hand-picked associations across dictionary refreshes.
    const selection = curated[literal];
    const senses = selection?.split(", ") ?? [];
    if (
      selection &&
      senses.length <= 2 &&
      senses.every((sense) => options.includes(sense))
    ) {
      meanings[literal] = selection;
    } else {
      console.error(
        `${literal}: choose one or two meanings from ${options.join(" | ")}`,
      );
    }
  }

  const missing = [...kanji].filter((character) => !meanings[character]);
  if (missing.length)
    throw new Error(
      `Update the selections in ${dictionary} for: ${missing.join("")}`,
    );

  const date = doc.getElementsByTagName("date_of_creation")[0]?.textContent;
  writeFileSync(
    dictionary,
    JSON.stringify({ source: "KANJIDIC2", date, meanings }, null, 2) + "\n",
  );
  console.log(`Extracted ${kanji.size} kanji from KANJIDIC2 (${date}).`);
}

void extractKanji();
