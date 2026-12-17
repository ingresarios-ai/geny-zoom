"use client";

interface CandlestickChartProps {
  title: string;
  pastPrices: number[];
  futurePrices?: number[] | null;
  compact?: boolean;
}

export function CandlestickChart({
  title,
  pastPrices,
  futurePrices,
  compact = false,
}: CandlestickChartProps) {
  const revealed = Array.isArray(futurePrices) && futurePrices.length > 0;
  const prices = revealed ? [...pastPrices, ...futurePrices] : pastPrices;

  if (prices.length === 0) {
    return null;
  }

  const min = Math.min(...prices) - 1;
  const max = Math.max(...prices) + 1;
  const range = Math.max(0.01, max - min);

  const width = 620;
  const height = 245;
  const padLeft = 18;
  const padRight = 56;
  const usableWidth = width - padLeft - padRight;
  const step = usableWidth / Math.max(1, prices.length);
  const candleWidth = Math.max(8, Math.min(18, step * 0.56));
  const yOf = (val: number) => 220 - ((val - min) / range) * 190;

  const gridLines = [0, 1, 2, 3, 4].map((i) => {
    const yy = 30 + i * 47.5;
    const label = (max - (i * range) / 4).toFixed(1);
    return { yy, label };
  });

  const dividerX = revealed
    ? padLeft + pastPrices.length * step - step * 0.12
    : null;

  return (
    <figure className="my-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Gráfico de velas sintéticas para ${title}${
          revealed ? " con futuro revelado" : " con futuro oculto"
        }`}
        className={`w-full h-auto rounded-xl bg-[#090e12]/70 border border-[#2b403c] ${
          compact ? "max-h-56" : ""
        }`}
      >
        <title>{`Escenario ${title}`}</title>
        {gridLines.map((g, idx) => (
          <g key={idx}>
            <line
              x1="12"
              y1={g.yy}
              x2={width - padRight + 4}
              y2={g.yy}
              stroke="#30433d"
              strokeDasharray="4 6"
            />
            <text
              x={width - padRight + 10}
              y={g.yy + 4}
              fill="#9aaea9"
              fontSize="11"
            >
              {g.label}
            </text>
          </g>
        ))}

        {prices.map((close, idx) => {
          const open = idx > 0 ? prices[idx - 1] : close - 0.35;
          const x = padLeft + idx * step + step * 0.4;
          const bullish = close >= open;
          const color = bullish ? "#c5ff48" : "#ff6685";
          const yHigh = yOf(Math.max(open, close) + 0.25);
          const yLow = yOf(Math.min(open, close) - 0.25);
          const yTop = Math.min(yOf(open), yOf(close));
          const bodyHeight = Math.max(3, Math.abs(yOf(open) - yOf(close)));

          return (
            <g key={idx}>
              <line
                x1={x}
                x2={x}
                y1={yHigh}
                y2={yLow}
                stroke={color}
                strokeWidth="2"
              />
              <rect
                x={x - candleWidth / 2}
                y={yTop}
                width={candleWidth}
                height={bodyHeight}
                fill={color}
                rx="2"
              />
            </g>
          );
        })}

        {dividerX !== null && (
          <g>
            <line
              x1={dividerX}
              x2={dividerX}
              y1="14"
              y2="232"
              stroke="#edf5ef"
              strokeDasharray="5 5"
              strokeOpacity="0.8"
            />
            <text
              x={Math.min(width - 130, dividerX + 6)}
              y="24"
              fill="#c5ff48"
              fontSize="10"
              fontWeight="700"
            >
              FUTURO REVELADO
            </text>
          </g>
        )}
      </svg>
      <figcaption className="mt-1.5 text-xs text-[#9aafa7]">
        Serie sintética educativa ({pastPrices.length} velas previas
        {revealed ? ` + ${futurePrices.length} reveladas` : " · futuro oculto"}
        ). No constituye señal de inversión.
      </figcaption>
    </figure>
  );
}
