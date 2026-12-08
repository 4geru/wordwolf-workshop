// CPUのアイコン画像の置き場所（ここ1か所を変えれば全員分が変わる）
// 条件: HTTPS で公開された PNG・正方形・1MB 以下
// ※ リポジトリを main に push するまでは 404 でアイコンは出ない
export const ICON_BASE_URL = "https://raw.githubusercontent.com/kaiton0503/wordwolf-workshop/main/assets/icons";

// 名前 → ファイル名
const iconFiles: Record<string, string> = {
    アキ: "aki.png",
    ハル: "haru.png",
    ナツ: "natsu.png",
};

// 名前に合うアイコンのURLを返す。知らない名前なら undefined（名前だけの sender になる）
export const iconUrlFor = (name: string): string | undefined => {
    const file = iconFiles[name];
    return file ? `${ICON_BASE_URL}/${file}` : undefined;
};
