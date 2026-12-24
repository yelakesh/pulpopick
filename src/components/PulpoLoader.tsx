import './PulpoLoader.css'

interface Props {
  /** What the app is doing. With null it is just a drawing, for example in an empty list. */
  message?: string | null
  size?: number
}

export function PulpoLoader({
  message = 'Grabando y trazando ruta...',
  size = 160,
}: Props) {
  return (
    <div className="pulpo-loader-container" role={message ? 'status' : undefined}>
      <div className="pulpo-wrapper" style={{ width: size, height: size }}>
        <svg
          className="pulpo-svg"
          viewBox="0 0 220 210"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            {/* Degradado principal del cuerpo (fiel al logo) */}
            <radialGradient id="pulpo-head-grad" cx="38%" cy="28%" r="70%">
              <stop offset="0%" stopColor="#c4ff57" />
              <stop offset="55%" stopColor="#7ed921" />
              <stop offset="100%" stopColor="#3c9914" />
            </radialGradient>

            {/* Degradado más oscuro para tentáculos traseros */}
            <linearGradient id="pulpo-tentacle-back" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#5cb818" />
              <stop offset="100%" stopColor="#2f7d10" />
            </linearGradient>

            {/* Degradado para tentáculos delanteros */}
            <linearGradient id="pulpo-tentacle-front" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#9cf032" />
              <stop offset="100%" stopColor="#48a815" />
            </linearGradient>
          </defs>

          {/* Carretera discontinua debajo del pulpo */}
          <g className="pulpo-road">
            <path
              d="M 18 178 Q 110 162, 202 178"
              stroke="#132329"
              strokeWidth="18"
              strokeLinecap="round"
            />
            <path
              className="pulpo-route-dash"
              d="M 28 178 Q 110 163, 192 178"
              stroke="#9cf032"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray="12 10"
            />
          </g>

          {/* Cuerpo animado */}
          <g className="pulpo-body-group">
            {/* Tentáculo trasero izquierdo */}
            <g className="tentacle t-back-left">
              <path
                d="M 78 122 C 56 120, 42 136, 48 152 C 52 162, 66 158, 63 148"
                stroke="#0f2027"
                strokeWidth="19"
                strokeLinecap="round"
              />
              <path
                d="M 78 122 C 56 120, 42 136, 48 152 C 52 162, 66 158, 63 148"
                stroke="url(#pulpo-tentacle-back)"
                strokeWidth="10"
                strokeLinecap="round"
              />
            </g>

            {/* Tentáculo trasero derecho */}
            <g className="tentacle t-back-right">
              <path
                d="M 142 122 C 164 120, 178 136, 172 152 C 168 162, 154 158, 157 148"
                stroke="#0f2027"
                strokeWidth="19"
                strokeLinecap="round"
              />
              <path
                d="M 142 122 C 164 120, 178 136, 172 152 C 168 162, 154 158, 157 148"
                stroke="url(#pulpo-tentacle-back)"
                strokeWidth="10"
                strokeLinecap="round"
              />
            </g>

            {/* Tentáculo izquierdo saludando / enroscado (estilo logo) */}
            <g className="tentacle t-wave-left">
              <path
                d="M 76 116 C 50 112, 30 96, 36 78 C 40 67, 54 68, 52 80 C 51 86, 45 87, 44 82"
                stroke="#0f2027"
                strokeWidth="22"
                strokeLinecap="round"
              />
              <path
                d="M 76 116 C 50 112, 30 96, 36 78 C 40 67, 54 68, 52 80 C 51 86, 45 87, 44 82"
                stroke="url(#pulpo-tentacle-front)"
                strokeWidth="13"
                strokeLinecap="round"
              />
              {/* Ventosas */}
              <circle cx="54" cy="112" r="2.6" fill="#d9ff9e" opacity="0.85" />
              <circle cx="44" cy="103" r="2.3" fill="#d9ff9e" opacity="0.85" />
              <circle cx="38" cy="91" r="2" fill="#d9ff9e" opacity="0.85" />
            </g>

            {/* Tentáculo derecho saludando / enroscado */}
            <g className="tentacle t-wave-right">
              <path
                d="M 144 116 C 170 112, 190 96, 184 78 C 180 67, 166 68, 168 80 C 169 86, 175 87, 176 82"
                stroke="#0f2027"
                strokeWidth="22"
                strokeLinecap="round"
              />
              <path
                d="M 144 116 C 170 112, 190 96, 184 78 C 180 67, 166 68, 168 80 C 169 86, 175 87, 176 82"
                stroke="url(#pulpo-tentacle-front)"
                strokeWidth="13"
                strokeLinecap="round"
              />
              {/* Ventosas */}
              <circle cx="166" cy="112" r="2.6" fill="#d9ff9e" opacity="0.85" />
              <circle cx="176" cy="103" r="2.3" fill="#d9ff9e" opacity="0.85" />
              <circle cx="182" cy="91" r="2" fill="#d9ff9e" opacity="0.85" />
            </g>

            {/* Tentáculos frontales inferiores */}
            <g className="tentacle t-front-left">
              <path
                d="M 92 128 C 88 148, 76 156, 68 152"
                stroke="#0f2027"
                strokeWidth="20"
                strokeLinecap="round"
              />
              <path
                d="M 92 128 C 88 148, 76 156, 68 152"
                stroke="url(#pulpo-tentacle-front)"
                strokeWidth="11"
                strokeLinecap="round"
              />
            </g>

            <g className="tentacle t-front-right">
              <path
                d="M 128 128 C 132 148, 144 156, 152 152"
                stroke="#0f2027"
                strokeWidth="20"
                strokeLinecap="round"
              />
              <path
                d="M 128 128 C 132 148, 144 156, 152 152"
                stroke="url(#pulpo-tentacle-front)"
                strokeWidth="11"
                strokeLinecap="round"
              />
            </g>

            {/* Cabeza redondeada con trazo grueso */}
            <path
              d="M 110 38 C 72 38, 56 68, 62 100 C 66 122, 84 134, 110 134 C 136 134, 154 122, 158 100 C 164 68, 148 38, 110 38 Z"
              fill="url(#pulpo-head-grad)"
              stroke="#0f2027"
              strokeWidth="5"
              strokeLinejoin="round"
            />

            {/* Brillos tipo cartoon en la frente */}
            <ellipse
              cx="88"
              cy="60"
              rx="14"
              ry="7"
              transform="rotate(-24 88 60)"
              fill="#e9ffbd"
              opacity="0.72"
            />
            <circle cx="109" cy="52" r="3.5" fill="#e9ffbd" opacity="0.65" />

            {/* Pequeñas manchas sutiles en la cabeza */}
            <circle cx="136" cy="64" r="4" fill="#3c9914" opacity="0.4" />
            <circle cx="144" cy="75" r="2.8" fill="#3c9914" opacity="0.35" />

            {/* Ojos con parpadeo */}
            <g className="pulpo-eyes">
              {/* Ojo izquierdo */}
              <ellipse cx="94" cy="96" rx="7.5" ry="9" fill="#0f2027" />
              <circle cx="91.5" cy="92.5" r="3" fill="#ffffff" />
              <circle cx="96.5" cy="99" r="1.4" fill="#ffffff" opacity="0.85" />

              {/* Ojo derecho */}
              <ellipse cx="126" cy="96" rx="7.5" ry="9" fill="#0f2027" />
              <circle cx="123.5" cy="92.5" r="3" fill="#ffffff" />
              <circle cx="128.5" cy="99" r="1.4" fill="#ffffff" opacity="0.85" />
            </g>

            {/* Sonrisa simpática */}
            <path
              d="M 103 108 Q 110 115, 117 108"
              stroke="#0f2027"
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />

            {/* Mofletes sutiles */}
            <ellipse cx="81" cy="107" rx="5.5" ry="3" fill="#a8ff3e" opacity="0.55" />
            <ellipse cx="139" cy="107" rx="5.5" ry="3" fill="#a8ff3e" opacity="0.55" />
          </g>
        </svg>
      </div>

      {message && <p className="pulpo-loader-text">{message}</p>}
    </div>
  )
}
