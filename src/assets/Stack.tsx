export default function Stack() {
  return (
    <svg aria-hidden="true" viewBox="0 0 700 470" className="art">
      <defs>
        <linearGradient id="glass" x2="1" y2="1">
          <stop stopColor="#8864ff" />
          <stop offset=".48" stopColor="#382193" />
          <stop offset="1" stopColor="#276cff" />
        </linearGradient>
        <linearGradient id="side">
          <stop stopColor="#764dff" />
          <stop offset=".05" stopColor="#311774" />
          <stop offset=".47" stopColor="#522abd" />
          <stop offset=".5" stopColor="#ad94ff" />
          <stop offset=".54" stopColor="#292593" />
          <stop offset=".96" stopColor="#101a60" />
          <stop offset="1" stopColor="#509aff" />
        </linearGradient>
        <linearGradient id="rim">
          <stop stopColor="#bb7aff" />
          <stop offset=".5" stopColor="#efeaff" />
          <stop offset="1" stopColor="#4facff" />
        </linearGradient>
        <filter id="shine" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <path
          id="tile"
          d="M-156 -9 L-17 -87 Q0 -96 17 -87 L156 -9 Q173 0 156 10 L17 88 Q0 97 -17 88 L-156 10 Q-173 0 -156 -9Z"
        />
        <pattern id="grid" width="80" height="46" patternUnits="userSpaceOnUse">
          <path
            d="M0 0L80 46M0 46L80 0"
            stroke="#847bff"
            opacity=".19"
            strokeWidth=".75"
          />
        </pattern>
      </defs>
      <rect width="700" height="470" fill="url(#grid)" />
      {[1, -1].map((d) => (
        <g
          key={d}
          transform={"translate(350 290) scale(" + d + " 1)"}
          fill="none"
          stroke={d === 1 ? "#439aff" : "#a361ff"}
        >
          {[
            [113, -54, 100],
            [155, -16, 128],
            [155, 10, 76],
            [121, 42, 145],
            [76, 64, 100],
            [44, 84, 66],
          ].map(([x, y, l], i) => {
            const h = i < 3 ? -1 : 1;
            return (
              <g
                key={i}
                transform={"translate(" + x + " " + y + ") scale(1 " + h + ")"}
              >
                <path
                  d={"M0 0l" + l + " " + l * 0.57 + "h58l90 52"}
                  opacity=".7"
                />
                <circle
                  cx={l}
                  cy={l * 0.57}
                  r="7"
                  filter="url(#shine)"
                  fill="currentColor"
                />
                <circle cx={l} cy={l * 0.57} r="3" fill="white" />
              </g>
            );
          })}
        </g>
      ))}
      {[302, 229, 156].map((y, i) => (
        <g key={y} transform={"translate(350 " + y + ")"}>
          <use
            href="#tile"
            y="25"
            fill="#5424ef"
            stroke="#774aff"
            strokeWidth="10"
            filter="url(#shine)"
          />
          <path
            d="M-164 0v23q0 6 8 11l139 78q17 9 34 0l139 -78q8 -5 8 -11V0"
            fill="url(#side)"
            stroke="url(#rim)"
          />
          <use
            href="#tile"
            fill={i === 2 ? "url(#glass)" : "#181056"}
            stroke="url(#rim)"
            strokeWidth="2"
          />
          <use
            href="#tile"
            transform="scale(.90)"
            fill="url(#grid)"
            stroke="#c3aaff"
            opacity=".6"
          />
          {[0, 1, 2].map((k) => (
            <circle
              key={k}
              cx={112 + k * 11}
              cy={49 - k * 6}
              r="2.4"
              fill="#90efff"
            />
          ))}
          {i !== 2 && (
            <use
              href="#tile"
              transform="scale(.75)"
              fill="#7146ff"
              stroke="white"
              strokeWidth="5"
              filter="url(#shine)"
            />
          )}
        </g>
      ))}
      <g
        transform="translate(350 151) scale(1 .77)"
        stroke="white"
        strokeWidth="7"
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          d="M0 -65Q29 -46 62 -43V-8Q62 41 0 69Q-62 41 -62 -8V-43Q-29 -46 0 -65Z"
          fill="#39239b"
        />
        <path d="M-19 -17l-17 16 17 16M19 -17l17 16 -17 16M6 -24L-6 22" />
      </g>
      {Array.from({ length: 65 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 137) % 700}
          cy={(i * i * 17) % 470}
          r={(i % 3) * 0.65 + 0.4}
          fill="#bacaff"
          opacity=".8"
        />
      ))}
    </svg>
  );
}
