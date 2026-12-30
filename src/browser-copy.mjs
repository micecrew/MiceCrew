// Only human-facing browser pages use these labels. OAuth fields and MCP stay unchanged.
const pages = {
  en: {
    title: "Pair an assistant",
    code: "Pairing code",
    verify:
      "Return to MiceCrew and approve only if both codes match. This code expires in five minutes. Never share it.",
    keepOpen:
      "Keep this page open. It continues automatically after confirmation.",
    open: "Allow pairing in MiceCrew first",
    closed:
      "In MiceCrew, choose Add computer, select the platform and click Add and pair. For a saved computer, choose Resume pairing and allow pairing for 10 minutes. Then return here.",
    retry: "Pairing allowed, try again",
    pending:
      "If a code is already visible, use that original window. A paired computer does not need to connect again.",
    ended: "Pairing has ended",
    resume:
      "Check the connection in MiceCrew. If authorization is still pending, allow pairing again and select Connect in the original app.",
    signedIn: "Signed in. Return to MiceCrew.",
  },
  "zh-Hant": {
    title: "助理配對",
    code: "配對碼",
    verify:
      "請回到 MiceCrew 工作台，確認兩邊的配對碼相同才按確認。配對碼五分鐘後過期，請勿交給任何人。",
    keepOpen: "請保留此頁，確認後會自動繼續。",
    open: "請先在 MiceCrew 開放配對",
    closed: "在 MiceCrew 按「新增電腦」，選平台、取名，再按「新增並配對」。若已建立電腦，請按「繼續配對」並「開放配對 10 分鐘」，再回到此頁。",
    retry: "已開放，重試連線",
    pending:
      "若已有配對碼，請使用原本顯示配對碼的視窗。已授權的電腦無須重複連線。",
    ended: "這次配對已結束",
    resume:
      "請先檢查 MiceCrew 的連線狀態。若尚未授權，重新開放配對後再到原 App 按 Connect。",
    signedIn: "本人驗證成功，可返回 MiceCrew 工作台。",
  },
  "zh-Hans": {
    title: "助手配对",
    code: "配对码",
    verify:
      "请回到 MiceCrew 工作台，仅在两边的配对码一致时确认。配对码五分钟后过期，请勿告诉任何人。",
    keepOpen: "请保持此页面打开，确认后会自动继续。",
    open: "请先在 MiceCrew 允许配对",
    closed:
      "在 MiceCrew 中点击“添加电脑”，选择平台、填写名称，再点击“添加并配对”。如果电脑已创建，点击“继续配对”并“开放配对 10 分钟”，再返回此页。",
    retry: "已允许，重试连接",
    pending:
      "如果已有配对码，请使用原来显示配对码的窗口。已授权的电脑无需重复连接。",
    ended: "本次配对已结束",
    resume:
      "请检查 MiceCrew 中的连接状态。若尚未授权，请重新允许配对，再到原应用中点击 Connect。",
    signedIn: "登录成功，请返回 MiceCrew 工作台。",
  },
  es: {
    title: "Vincular asistente",
    code: "Código de vinculación",
    verify:
      "Vuelve a MiceCrew y confirma solo si coinciden los dos códigos. El código caduca en cinco minutos. No lo compartas con nadie.",
    keepOpen:
      "Deja abierta esta página. Continuará automáticamente al confirmar.",
    open: "Permite primero la vinculación en MiceCrew",
    closed:
      "En MiceCrew, pulsa Añadir equipo, elige la plataforma y selecciona Añadir y vincular. Si el equipo ya existe, pulsa Continuar vinculación y permite la vinculación durante 10 minutos. Después vuelve aquí.",
    retry: "Ya la he permitido, reintentar",
    pending:
      "Si ya hay un código, usa la ventana donde apareció. Un equipo vinculado no necesita volver a conectarse.",
    ended: "La vinculación ha finalizado",
    resume:
      "Comprueba la conexión en MiceCrew. Si falta la autorización, vuelve a permitir la vinculación y pulsa Connect en la app original.",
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
    const [base, scriptOrRegion] = tag.split(/[-_]/);
    if (base === "es" || base === "en") {
      lang = base;
      break;
    }
    if (base === "zh") {
      lang = ["hans", "cn", "sg", "my"].includes(scriptOrRegion)
        ? "zh-Hans"
        : "zh-Hant";
      break;
    }
  }
  return { lang, ...pages[lang] };
}
