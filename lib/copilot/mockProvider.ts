import { CopilotRequest, StreamEvent } from "./protocol";
import { runTool } from "./tools";

// A stand-in for a real streaming LLM. It performs the same *shape* of work
// a tool-calling model would — pick a tool, call it, narrate the result
// token-by-token — but with deterministic routing instead of a neural net.
// Replacing this generator with an Anthropic/OpenAI streaming call is the
// only change needed to go live; the route and the UI stay identical.

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function parseWindow(q: string): number {
  const m = q.match(/(\d+)\s*(gi[oờ]|h(?:our)?|ph[uú]t|min|m)\b/i);
  if (!m) return 10;
  const n = parseInt(m[1], 10);
  const unit = m[2].toLowerCase();
  if (unit.startsWith("gi") || unit === "h" || unit === "hour") return n * 60;
  return n;
}

function pickTool(q: string): string {
  const s = q.toLowerCase();
  if (/(bi[eế]n ?đ[oộ]ng|bi[eê]n đ[oộ]|dao đ[oộ]ng|volatil|swing)/.test(s))
    return "get_volatility";
  if (
    /(mua|b[aá]n|kh[oố]i l[uư][oợ]ng|d[oò]ng ti[eề]n|[aá]p l[uự]c|buy|sell|volume|flow|taker)/.test(
      s,
    )
  )
    return "get_order_flow";
  return "get_price_summary";
}

const fmt = (n: number | null, dp = 2) =>
  n === null || Number.isNaN(n)
    ? "—"
    : n.toLocaleString("en-US", {
        minimumFractionDigits: dp,
        maximumFractionDigits: dp,
      });

function narrate(
  tool: string,
  result: Record<string, unknown>,
  symbol: string,
): string {
  const w = result.windowMinutes as number;
  const base = symbol.replace(/USDT$/, "");
  if (result.samples === 0 || result.error) {
    return `Chưa đủ dữ liệu cho ${base} trong ${w} phút qua — feed vừa kết nối, thử lại sau vài giây nhé.`;
  }
  switch (tool) {
    case "get_price_summary": {
      const pct = result.changePct as number;
      const dir = pct > 0.02 ? "tăng" : pct < -0.02 ? "giảm" : "đi ngang";
      return `Trong ${w} phút qua, ${base} ${dir} ${fmt(Math.abs(pct))}% (${(pct as number) >= 0 ? "+" : "-"}${fmt(Math.abs(result.changeAbs as number))} USDT). Giá hiện tại ${fmt(result.last as number)}, cao nhất ${fmt(result.high as number)}, thấp nhất ${fmt(result.low as number)}, VWAP ${fmt(result.vwap as number)}. Dựa trên ${result.samples} lệnh khớp.`;
    }
    case "get_volatility": {
      const rp = result.rangePct as number;
      const level = rp > 0.5 ? "cao" : rp > 0.15 ? "vừa phải" : "thấp";
      return `Biến động ${base} trong ${w} phút qua ở mức ${level}: biên độ ${fmt(rp)}% (${fmt(result.range as number)} USDT giữa đỉnh ${fmt(result.high as number)} và đáy ${fmt(result.low as number)}). Tính trên ${result.samples} lệnh.`;
    }
    case "get_order_flow": {
      const ratio = (result.buyRatio as number) * 100;
      const bias =
        ratio > 55 ? "phe mua áp đảo" : ratio < 45 ? "phe bán áp đảo" : "khá cân bằng";
      return `Dòng lệnh ${base} ${w} phút qua ${bias}: ${fmt(ratio)}% khối lượng là lệnh mua chủ động (mua ${fmt(result.buyVolume as number, 3)} vs bán ${fmt(result.sellVolume as number, 3)} ${base}). ${result.samples} lệnh được tính.`;
    }
    default:
      return "Mình chưa xử lý được câu hỏi này.";
  }
}

export async function* runMockCopilot(
  req: CopilotRequest,
): AsyncGenerator<StreamEvent> {
  const question =
    [...req.messages].reverse().find((m) => m.role === "user")?.content ?? "";

  yield { type: "status", text: "Đang đọc dữ liệu thị trường…" };
  await sleep(180);

  const tool = pickTool(question);
  const windowMinutes = parseWindow(question);
  const args = { windowMinutes };

  yield { type: "tool_call", name: tool, args };
  await sleep(220);

  const result = runTool(tool, args, req.context) as Record<string, unknown>;
  yield { type: "tool_result", name: tool, result };
  await sleep(120);

  const answer = narrate(tool, result, req.context.symbol);

  // Stream token-by-token, roughly word-chunked, like a real LLM.
  const tokens = answer.match(/\S+\s*/g) ?? [answer];
  for (const tk of tokens) {
    yield { type: "token", text: tk };
    await sleep(18 + Math.random() * 34);
  }

  yield { type: "done" };
}
