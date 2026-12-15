// 디자인 토큰 원본(tokens.json)을 읽어 app/tokens.css(Tailwind @theme)를 만든다. (DS1, 12/15)
// 실행: node design-tokens/build.mjs
// 새 패키지 없이 Node만 쓴다. 만든 파일은 커밋한다(Vercel 빌드에 단계를 더하지 않으려고).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const tokens = JSON.parse(readFileSync(join(here, "tokens.json"), "utf8"));

// tokens.json 묶음 이름 → CSS 변수 앞머리 (Tailwind v4 이름 규칙)
// type → 글자 크기(--text-*, lineHeight가 있으면 --text-*--line-height도), space → 간격·누르는 크기(--spacing-*)
const GROUPS = [
  ["color", "--color-"],
  ["font", "--font-"],
  ["type", "--text-"],
  ["space", "--spacing-"],
  ["radius", "--radius-"],
  ["shadow", "--shadow-"],
];

const known = new Set(GROUPS.map(([g]) => g));
for (const key of Object.keys(tokens)) {
  if (!key.startsWith("$") && !known.has(key)) {
    throw new Error(`tokens.json에 모르는 묶음이 있어요: ${key}`);
  }
}

const blocks = GROUPS.filter(([group]) => tokens[group]).map(([group, prefix]) =>
  Object.entries(tokens[group])
    .map(([name, { value, lineHeight, note }]) => {
      if (typeof value !== "string" || value.trim() === "") {
        throw new Error(`값이 비었어요: ${group}.${name}`);
      }
      const line = `  ${prefix}${name}: ${value};${note ? ` /* ${note} */` : ""}`;
      return lineHeight ? `${line}\n  ${prefix}${name}--line-height: ${lineHeight};` : line;
    })
    .join("\n"),
);

const css = `/* 이 파일은 design-tokens/build.mjs가 만든다. 직접 고치지 말고
   design-tokens/tokens.json을 고친 뒤 \`node design-tokens/build.mjs\`를 실행한다.
   static: 화면이 아직 안 쓰는 이름도 CSS 변수로 늘 만든다(앱·위젯이 같은 값을 읽게) */
@theme static {
${blocks.join("\n\n")}
}
`;

const out = join(here, "..", "app", "tokens.css");
writeFileSync(out, css);
console.log(`만들었어요: app/tokens.css (${css.split("\n").length}줄)`);

// CSS를 못 쓰는 곳(뷰포트 themeColor · manifest)이 같은 색을 읽도록 TS 파일도 만든다
const colors = Object.fromEntries(
  Object.entries(tokens.color).map(([name, { value }]) => [name, value]),
);
const ts = `// 이 파일은 design-tokens/build.mjs가 만든다. 직접 고치지 말 것.
export const colors = ${JSON.stringify(colors, null, 2)} as const;
`;
writeFileSync(join(here, "..", "lib", "design-tokens.ts"), ts);
console.log("만들었어요: lib/design-tokens.ts");
