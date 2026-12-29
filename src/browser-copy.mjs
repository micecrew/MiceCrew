// Only human-facing browser pages use these labels. OAuth fields and MCP stay unchanged.
const pages = {
  en: {
    title: "Pair an assistant",
    code: "Pairing code",
    verify:
      "Return to MiceCrew and approve only if both codes match. This code expires in five minutes. Never share it.",
    closed:
      "In MiceCrew, choose this assistant and allow pairing for 10 minutes. If it is already paired, revoke the existing access first.",
    signedIn: "Signed in. Return to MiceCrew.",
  },
  "zh-Hant": {
    title: "助理配對",
    code: "配對碼",
    verify:
      "請回到 MiceCrew 工作台，確認兩邊的配對碼相同才按確認。配對碼五分鐘後過期，請勿交給任何人。",
    closed:
      "請先在自己的工作台選取該助理，按「開放配對 10 分鐘」。已配對時須先撤銷舊授權。",
    signedIn: "本人驗證成功，可返回 MiceCrew 工作台。",
  },
  "zh-Hans": {
    title: "助手配对",
    code: "配对码",
    verify:
      "请回到 MiceCrew 工作台，仅在两边的配对码一致时确认。配对码五分钟后过期，请勿告诉任何人。",
    closed:
      "请先在 MiceCrew 工作台中选择该助手，点击“允许配对 10 分钟”。如果已经配对，请先撤销原来的授权。",
    signedIn: "登录成功，请返回 MiceCrew 工作台。",
  },
  es: {
    title: "Vincular asistente",
    code: "Código de vinculación",
    verify:
      "Vuelve a MiceCrew y confirma solo si coinciden los dos códigos. El código caduca en cinco minutos. No lo compartas con nadie.",
    closed:
      "En MiceCrew, elige el asistente y permite la vinculación durante 10 minutos. Si ya está vinculado, revoca el acceso anterior primero.",
    signedIn: "Sesión iniciada. Vuelve a MiceCrew.",
  },
};

export function browserCopy(request) {
  const preferences = request?.headers.get("accept-language") || "";
  const choices = preferences
    .toLowerCase()
    .split(",")
    .map((entry) => {
      const [tag, weight = "1"] = entry.trim().split(/\s*;\s*q=/);
      return { tag, weight: Number(weight) };
    })
    .filter(({ weight }) => weight > 0 && weight <= 1)
    .sort((a, b) => b.weight - a.weight);
  let lang = "en";
  for (const { tag } of choices) {
    const [base, ...parts] = tag.split("-");
    if (base === "es" || base === "en") {
      lang = base;
      break;
    }
    if (base === "zh") {
      lang =
        parts.includes("hant") ||
        (!parts.includes("hans") &&
          parts.some((v) => ["tw", "mo", "hk"].includes(v)))
          ? "zh-Hant"
          : "zh-Hans";
      break;
    }
  }
  return { lang, ...pages[lang] };
}
