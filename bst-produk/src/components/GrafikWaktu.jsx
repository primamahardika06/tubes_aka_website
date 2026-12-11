import { useEffect, useId, useMemo, useRef, useState } from 'react';

function buildSmoothPath(points) {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return path;
}

function buildAreaPath(points, baselineY) {
  if (points.length === 0) return '';
  const line = buildSmoothPath(points);
  const last = points[points.length - 1];
  const first = points[0];
  return `${line} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;
}

export default function GrafikWaktu({ rows, activeRow, method, repeats }) {
  const uid = useId();
  const containerRef = useRef(null);
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [containerWidth, setContainerWidth] = useState(620);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const w = el.clientWidth;
      if (w > 0) setContainerWidth(w);
    };
    updateWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  const isCompact = containerWidth < 460;
  const chartWidth = Math.max(260, Math.round(containerWidth));
  const chartHeight = isCompact ? 196 : 224;
  const padTop = isCompact ? 16 : 18;
  const padRight = isCompact ? 16 : 24;
  const padBottom = isCompact ? 30 : 32;
  const padLeft = isCompact ? 38 : 46;
  const plotW = Math.max(120, chartWidth - padLeft - padRight);
  const plotH = Math.max(80, chartHeight - padTop - padBottom);

  const { maxY, iterPoints, recPoints, yTicks } = useMemo(() => {
    if (!rows || rows.length === 0) {
      return { maxY: 1, iterPoints: [], recPoints: [], yTicks: [0, 0.25, 0.5, 0.75, 1] };
    }

    let highest = 0;
    for (const r of rows) {
      if (r.iterativeMs != null && r.iterativeMs > highest) highest = r.iterativeMs;
      if (r.recursiveMs != null && r.recursiveMs > highest) highest = r.recursiveMs;
    }

    const paddedMax = highest > 0 ? highest * 1.18 : 1;
    const stepCount = 4;
    const ticks = Array.from({ length: stepCount + 1 }, (_, i) => (paddedMax / stepCount) * i);

    const getX = (idx) =>
      rows.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / (rows.length - 1)) * plotW;
    const getY = (val) => padTop + plotH - (val / paddedMax) * plotH;

    const iPts = [];
    const rPts = [];

    rows.forEach((row, idx) => {
      const x = getX(idx);
      if (row.iterativeMs != null) {
        iPts.push({ x, y: getY(row.iterativeMs), value: row.iterativeMs, n: row.n, idx });
      }
      if (row.recursiveMs != null) {
        rPts.push({ x, y: getY(row.recursiveMs), value: row.recursiveMs, n: row.n, idx });
      }
    });

    return { maxY: paddedMax, iterPoints: iPts, recPoints: rPts, yTicks: ticks };
  }, [rows, plotW, plotH, padLeft, padTop]);

  const iterMs = activeRow?.iterativeMs;
  const recMs = activeRow?.recursiveMs;
  const maxBarMs = Math.max(iterMs || 0, recMs || 0, 0.001);
  const iterBarPct = iterMs != null ? Math.max(6, (iterMs / maxBarMs) * 100) : 0;
  const recBarPct = recMs != null ? Math.max(6, (recMs / maxBarMs) * 100) : 0;

  const showIter = method !== 'rekursif' && iterPoints.length > 0;
  const showRec = method !== 'iteratif' && recPoints.length > 0;
  const hoveredRow = hoveredIdx != null && rows[hoveredIdx] ? rows[hoveredIdx] : null;
  const hoveredX =
    hoveredIdx != null && rows.length > 0
      ? rows.length === 1
        ? padLeft + plotW / 2
        : padLeft + (hoveredIdx / (rows.length - 1)) * plotW
      : null;

  return (
    <section className="card" aria-labelledby="chart-heading">
      <div className="card-header">
        <div>
          <h2 id="chart-heading" className="card-title">
            Grafik Running Time (ms)
          </h2>
          <p className="card-subtitle">
            Pertumbuhan median waktu eksekusi ({activeRow?.repeatsUsed ?? repeats ?? 10} pengulangan) terhadap ukuran input n
          </p>
        </div>

        <div className="chart-legend-inline">
          {showIter && (
            <span className="chart-legend-item">
              <span className="legend-dot is-iter" style={{ marginTop: 0 }} />
              <span>Iteratif</span>
            </span>
          )}
          {showRec && (
            <span className="chart-legend-item">
              <span className="legend-dot is-rec" style={{ marginTop: 0 }} />
              <span>Rekursif</span>
            </span>
          )}
        </div>
      </div>

      <div
        ref={containerRef}
        className="chart-container"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
          role="img"
          aria-label="Grafik perbandingan running time iteratif dan rekursif terhadap ukuran input n"
        >
          <defs>
            <linearGradient id={`grad-iter-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4354A4" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#4354A4" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id={`grad-rec-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#EF8D57" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#EF8D57" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Grid horizontal & label Y */}
          {yTicks.map((tick, idx) => {
            const y = padTop + plotH - (tick / maxY) * plotH;
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={chartWidth - padRight}
                  y2={y}
                  stroke="#E1E6F2"
                  strokeWidth="1"
                  strokeDasharray={idx === 0 ? undefined : '3 4'}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill="#666B80"
                  fontSize="10.5"
                  fontFamily="var(--font-mono)"
                >
                  {tick.toFixed(tick < 1 && tick > 0 ? 2 : 1)}
                </text>
              </g>
            );
          })}

          {/* Garis crosshair saat hover */}
          {hoveredX != null && (
            <line
              x1={hoveredX}
              y1={padTop}
              x2={hoveredX}
              y2={padTop + plotH}
              stroke="#757682"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.6"
            />
          )}

          {/* Area & Kurva Rekursif */}
          {showRec && (
            <>
              <path d={buildAreaPath(recPoints, padTop + plotH)} fill={`url(#grad-rec-${uid})`} />
              <path
                d={buildSmoothPath(recPoints)}
                fill="none"
                stroke="#EF8D57"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </>
          )}

          {/* Area & Kurva Iteratif */}
          {showIter && (
            <>
              <path d={buildAreaPath(iterPoints, padTop + plotH)} fill={`url(#grad-iter-${uid})`} />
              <path
                d={buildSmoothPath(iterPoints)}
                fill="none"
                stroke="#2A3C88"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </>
          )}

          {/* Titik data & Label X */}
          {rows.map((row, idx) => {
            const x =
              rows.length === 1
                ? padLeft + plotW / 2
                : padLeft + (idx / (rows.length - 1)) * plotW;
            const iPt = iterPoints.find((p) => p.idx === idx);
            const rPt = recPoints.find((p) => p.idx === idx);
            const isHovered = hoveredIdx === idx;
            const isActive = activeRow?.n === row.n;
            const showLabel =
              !isCompact ||
              rows.length <= 5 ||
              idx === 0 ||
              idx === rows.length - 1 ||
              idx % 2 === 0 ||
              isHovered ||
              isActive;
            const formattedN =
              row.n >= 1000000
                ? `${(row.n / 1000000).toFixed(1)}M`
                : row.n >= 1000
                  ? `${row.n >= 10000 ? Math.round(row.n / 1000) : (row.n / 1000).toFixed(1)}K`
                  : String(row.n);

            return (
              <g
                key={row.n}
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() => setHoveredIdx((prev) => (prev === idx ? null : idx))}
                onFocus={() => setHoveredIdx(idx)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setHoveredIdx((prev) => (prev === idx ? null : idx));
                  }
                }}
                tabIndex={0}
                role="button"
                aria-label={`n = ${row.n.toLocaleString('id-ID')}`}
                style={{ cursor: 'pointer', outline: 'none' }}
              >
                {/* Hit area tak terlihat untuk interaksi hover & sentuh nyaman */}
                <rect
                  x={x - (isCompact ? 20 : 24)}
                  y={padTop}
                  width={isCompact ? 40 : 48}
                  height={plotH + 26}
                  fill="transparent"
                />

                {rPt && showRec && (
                  <circle
                    cx={rPt.x}
                    cy={rPt.y}
                    r={isHovered || isActive ? 5.2 : 4}
                    fill="#FFFFFF"
                    stroke="#B64D18"
                    strokeWidth="2.3"
                  />
                )}

                {iPt && showIter && (
                  <circle
                    cx={iPt.x}
                    cy={iPt.y}
                    r={isHovered || isActive ? 5.2 : 4}
                    fill="#FFFFFF"
                    stroke="#2A3C88"
                    strokeWidth="2.3"
                  />
                )}

                {showLabel && (
                  <text
                    x={x}
                    y={chartHeight - 8}
                    textAnchor={
                      idx === 0 ? 'start' : idx === rows.length - 1 ? 'end' : 'middle'
                    }
                    fill={isActive || isHovered ? '#2A3C88' : '#666B80'}
                    fontWeight={isActive || isHovered ? '700' : '500'}
                    fontSize={isCompact ? '10' : '10.5'}
                    fontFamily="var(--font-mono)"
                  >
                    {isCompact ? formattedN : row.n >= 1000000 ? `${(row.n / 1000000).toFixed(2)}M` : row.n >= 100000 ? `${Math.round(row.n / 1000)}K` : `n=${row.n}`}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {hoveredRow && hoveredX != null && (
          <div
            className="chart-tooltip mono-num"
            style={{
              left: `${Math.min(88, Math.max(12, (hoveredX / chartWidth) * 100))}%`,
              transform: 'translateX(-50%)',
              top: 6,
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 3 }}>n = {hoveredRow.n.toLocaleString('id-ID')}</div>
            {hoveredRow.iterativeMs != null && (
              <div>Iteratif: {hoveredRow.iterativeMs.toFixed(3)} ms</div>
            )}
            {hoveredRow.recursiveMs != null && (
              <div>Rekursif: {hoveredRow.recursiveMs.toFixed(3)} ms</div>
            )}
            {hoveredRow.ratio != null && (
              <div style={{ opacity: 0.85, marginTop: 2 }}>Rasio: {hoveredRow.ratio.toFixed(2)}x</div>
            )}
          </div>
        )}
      </div>

      <div className="load-bars-row">
        <div className="load-bar-item">
          <div className="load-bar-head">
            <span>Beban Waktu Iteratif</span>
            <strong className="mono-num" style={{ color: 'var(--primary)' }}>
              {iterMs != null ? `${iterMs.toFixed(3)} ms` : '—'}
            </strong>
          </div>
          <div className="load-bar-track">
            <div className="load-bar-fill is-iter" style={{ width: `${iterBarPct}%` }} />
          </div>
        </div>

        <div className="load-bar-item">
          <div className="load-bar-head">
            <span>Beban Waktu Rekursif</span>
            <strong className="mono-num" style={{ color: 'var(--secondary)' }}>
              {recMs != null ? `${recMs.toFixed(3)} ms` : '—'}
            </strong>
          </div>
          <div className="load-bar-track is-rec">
            <div className="load-bar-fill is-rec" style={{ width: `${recBarPct}%` }} />
          </div>
        </div>
      </div>
    </section>
  );
}

